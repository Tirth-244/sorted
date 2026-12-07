import json
import time
from typing import Any
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, Field, ValidationError

from app.ai.base import (
    AIConfigurationError,
    AIProvider,
    AIProviderError,
    AIRateLimitError,
    AIResponseFormatError,
    AITimeoutError,
    AITokenLimitError,
)
from app.ai.prompts import build_system_prompt, build_user_prompt
from app.config import get_settings
from app.models.task import TaskPriority, TaskStatus
from app.schemas.ai import AIIntent, AIStructuredPlan
from app.utils.logger import get_logger

logger = get_logger("app.ai.gemini")

PLACEHOLDER_KEYS = {"", "your-gemini-api-key-here", "changeme"}

# Temporary server-side errors: worth retrying the same model after a short wait
RETRYABLE_SAME_MODEL = {500, 503}
# Quota exhausted or model unavailable for this key: switch to the next model
TRY_NEXT_MODEL = {429, 404}
RETRY_BACKOFF_SECONDS = 1.0


# Lightweight schemas sent to Gemini's constrained-decoding engine to avoid
# state-explosion errors from length/range/date-time regex constraints.
# Output is still strictly validated by AIStructuredPlan in Python afterward.
class _GeminiProposedTask(BaseModel):
    title: str
    description: str | None = None
    priority: TaskPriority = TaskPriority.MEDIUM
    due_date: str | None = Field(
        default=None, description="ISO 8601 UTC datetime string or null"
    )


class _GeminiProposedTaskUpdate(BaseModel):
    task_id: int
    title: str | None = None
    description: str | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    due_date: str | None = Field(
        default=None, description="ISO 8601 UTC datetime string or null"
    )


class _GeminiProposedTaskDelete(BaseModel):
    task_id: int
    title: str | None = None
    reason: str | None = None


class _GeminiTaskFilter(BaseModel):
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    overdue_only: bool = False
    search: str | None = None


class _GeminiStructuredPlanSchema(BaseModel):
    intent: AIIntent
    assistant_message: str
    clarification_question: str | None = None
    requires_confirmation: bool = False
    proposed_tasks: list[_GeminiProposedTask] = Field(default_factory=list)
    proposed_updates: list[_GeminiProposedTaskUpdate] = Field(default_factory=list)
    proposed_deletes: list[_GeminiProposedTaskDelete] = Field(default_factory=list)
    task_filter: _GeminiTaskFilter | None = None
    prioritized_task_ids: list[int] = Field(default_factory=list)


class GeminiProvider(AIProvider):
    """Google Gemini implementation of AIProvider using structured JSON outputs."""

    def __init__(self, api_key: str | None = None, model: str | None = None) -> None:
        settings = get_settings()
        self.api_key = (api_key if api_key is not None else settings.gemini_api_key) or ""
        self.model = model or settings.gemini_model
        self.timeout_ms = settings.ai_timeout_seconds * 1000
        self.max_output_tokens = settings.ai_max_output_tokens
        self.max_retries = settings.ai_max_retries
        # Main model first, then fallbacks (duplicates removed, order kept)
        self.models = list(dict.fromkeys([self.model, *settings.gemini_fallback_models]))

    def _get_client(self) -> genai.Client:
        cleaned_key = self.api_key.strip()
        if cleaned_key.lower() in PLACEHOLDER_KEYS:
            raise AIConfigurationError(
                "AI service is not configured. Set a valid GEMINI_API_KEY in .env."
            )
        return genai.Client(
            api_key=cleaned_key,
            http_options=types.HttpOptions(timeout=self.timeout_ms),
        )

    def generate_plan(
        self,
        *,
        user_message: str,
        user_timezone: str,
        existing_tasks: list[dict[str, Any]],
        conversation_history: list[dict[str, str]],
    ) -> AIStructuredPlan:
        client = self._get_client()
        system_instruction = build_system_prompt(user_timezone)
        contents = build_user_prompt(
            user_message=user_message,
            existing_tasks=existing_tasks,
            conversation_history=conversation_history,
        )

        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.2,
            max_output_tokens=self.max_output_tokens,
            response_mime_type="application/json",
            response_schema=_GeminiStructuredPlanSchema,
        )

        response = self._generate_with_fallback(client, contents, config)
        return self._parse_response(response)

    def _generate_with_fallback(
        self, client: genai.Client, contents: str, config: types.GenerateContentConfig
    ) -> Any:
        """Call Gemini, retrying temporary errors and falling back to other free models.

        - 500/503 (overloaded): retry the same model with a short backoff.
        - 429 (quota) / 404 (model unavailable): move straight to the next model.
        - Anything else (bad key, token limit, ...): fail immediately.
        The whole loop stays inside the configured AI timeout budget.
        """
        deadline = time.monotonic() + self.timeout_ms / 1000
        last_error: errors.APIError | None = None

        for model in self.models:
            for attempt in range(self.max_retries + 1):
                try:
                    response = self._call_model(client, model, contents, config)
                    if model != self.model or attempt:
                        logger.info("Gemini succeeded with model=%s attempt=%s", model, attempt + 1)
                    return response
                except errors.APIError as exc:
                    last_error = exc
                    code = getattr(exc, "code", None)
                    logger.warning("Gemini model=%s attempt=%s failed status=%s", model, attempt + 1, code)
                    if code in RETRYABLE_SAME_MODEL and attempt < self.max_retries:
                        backoff = RETRY_BACKOFF_SECONDS * (2**attempt)
                        if time.monotonic() + backoff >= deadline:
                            break
                        time.sleep(backoff)
                        continue
                    if code in RETRYABLE_SAME_MODEL or code in TRY_NEXT_MODEL:
                        break  # give up on this model, try the next one
                    self._handle_api_error(exc)
            if time.monotonic() >= deadline:
                break

        assert last_error is not None
        self._handle_api_error(last_error)

    def _call_model(
        self,
        client: genai.Client,
        model: str,
        contents: str,
        config: types.GenerateContentConfig,
    ) -> Any:
        try:
            return client.models.generate_content(
                model=model,
                contents=contents,
                config=config,
            )
        except errors.APIError:
            raise
        except TimeoutError as exc:
            logger.warning("Gemini request timed out: %s", exc)
            raise AITimeoutError("AI service timed out. Please try again.") from exc
        except Exception as exc:
            exc_name = type(exc).__name__.lower()
            if "timeout" in exc_name:
                logger.warning("Gemini transport timeout (%s): %s", exc_name, exc)
                raise AITimeoutError("AI service timed out. Please try again.") from exc
            logger.error("Unexpected Gemini client error (%s): %s", type(exc).__name__, exc)
            raise AIProviderError("AI service is temporarily unavailable.") from exc

    def _handle_api_error(self, exc: errors.APIError) -> None:
        code = getattr(exc, "code", None)
        detail_text = str(exc)
        logger.warning("Gemini APIError status=%s detail=%s", code, detail_text)
        if code == 429:
            raise AIRateLimitError(
                "AI rate limit reached. Please wait a moment and try again."
            ) from exc
        if code in (408, 504):
            raise AITimeoutError("AI service timed out. Please try again.") from exc
        if code == 503:
            raise AIProviderError(
                "AI service is temporarily busy (high demand). Please try again shortly.",
                status_code=503,
            ) from exc
        if code in (401, 403) or (code == 400 and "api key" in detail_text.lower()):
            raise AIConfigurationError(
                "AI API key is invalid or unauthorized. Check GEMINI_API_KEY."
            ) from exc
        if code == 404:
            raise AIConfigurationError(
                f"Configured AI model '{self.model}' was not found. Check GEMINI_MODEL."
            ) from exc
        if code == 400 and "token" in detail_text.lower():
            raise AITokenLimitError(
                "Request exceeded the AI token limit. Try a shorter message."
            ) from exc
        raise AIProviderError("AI provider returned an error. Please try again.") from exc

    def _parse_response(self, response: Any) -> AIStructuredPlan:
        candidates = getattr(response, "candidates", None) or []
        if candidates:
            finish_reason = str(getattr(candidates[0], "finish_reason", "")).upper()
            if "MAX_TOKENS" in finish_reason:
                logger.warning("Gemini response truncated due to MAX_TOKENS")
                raise AITokenLimitError(
                    "AI response exceeded token limit. Please ask for fewer tasks at once."
                )

        raw_text = getattr(response, "text", None)
        if not raw_text or not isinstance(raw_text, str):
            raise AIResponseFormatError(
                "AI returned an empty response. No tasks were modified."
            )

        try:
            data = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            logger.warning("Gemini returned invalid JSON: %s", exc)
            raise AIResponseFormatError(
                "AI returned malformed JSON. No tasks were modified."
            ) from exc

        # Normalize empty due_date strings to None before strict Pydantic validation
        if isinstance(data, dict):
            for key in ("proposed_tasks", "proposed_updates"):
                items = data.get(key)
                if isinstance(items, list):
                    for item in items:
                        if isinstance(item, dict) and item.get("due_date") == "":
                            item["due_date"] = None

        try:
            return AIStructuredPlan.model_validate(data)
        except ValidationError as exc:
            logger.warning("Gemini JSON failed Pydantic validation: %s", exc)
            raise AIResponseFormatError(
                "AI response did not match the expected structure. No tasks were modified."
            ) from exc
