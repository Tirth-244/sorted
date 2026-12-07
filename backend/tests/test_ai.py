from types import SimpleNamespace
from fastapi.testclient import TestClient
from google.genai import errors
import pytest

from app.ai.base import (
    AIConfigurationError,
    AIProvider,
    AIRateLimitError,
    AIResponseFormatError,
    AITimeoutError,
    AITokenLimitError,
)
from app.ai.gemini_provider import GeminiProvider
from app.main import app
from app.routes.ai import get_ai_provider
from app.schemas.ai import (
    AIIntent,
    AIProposedTask,
    AIProposedTaskDelete,
    AIProposedTaskUpdate,
    AIStructuredPlan,
    AITaskFilter,
)


class _StubAIProvider(AIProvider):
    def __init__(self, plan: AIStructuredPlan | None = None, error: Exception | None = None) -> None:
        self.plan = plan
        self.error = error

    def generate_plan(self, **kwargs) -> AIStructuredPlan:
        if self.error is not None:
            raise self.error
        assert self.plan is not None
        return self.plan


def test_gemini_provider_rejects_missing_or_placeholder_key() -> None:
    for key in ("", "your-gemini-api-key-here", "changeme"):
        provider = GeminiProvider(api_key=key)
        with pytest.raises(AIConfigurationError) as exc_info:
            provider.generate_plan(
                user_message="Create a task",
                user_timezone="UTC",
                existing_tasks=[],
                conversation_history=[],
            )
        assert exc_info.value.status_code == 503


def test_gemini_provider_rejects_invalid_json_and_schema_mismatch() -> None:
    provider = GeminiProvider(api_key="dummy-non-placeholder-key")

    with pytest.raises(AIResponseFormatError) as bad_json:
        provider._parse_response(SimpleNamespace(candidates=[], text="not json"))
    assert bad_json.value.status_code == 502

    with pytest.raises(AIResponseFormatError) as bad_schema:
        provider._parse_response(
            SimpleNamespace(candidates=[], text='{"intent": "unknown_intent"}')
        )
    assert bad_schema.value.status_code == 502

    with pytest.raises(AITokenLimitError) as token_err:
        provider._parse_response(
            SimpleNamespace(
                candidates=[SimpleNamespace(finish_reason="MAX_TOKENS")],
                text='{"intent":"create_tasks"}',
            )
        )
    assert token_err.value.status_code == 502


def test_gemini_provider_maps_api_errors_cleanly() -> None:
    provider = GeminiProvider(api_key="dummy-non-placeholder-key")

    with pytest.raises(AIRateLimitError) as rate_err:
        provider._handle_api_error(errors.APIError(429, {"error": {"message": "Quota"}}))
    assert rate_err.value.status_code == 429

    with pytest.raises(AITimeoutError) as timeout_err:
        provider._handle_api_error(errors.APIError(504, {"error": {"message": "Timeout"}}))
    assert timeout_err.value.status_code == 504

    with pytest.raises(AIConfigurationError) as not_found_err:
        provider._handle_api_error(errors.APIError(404, {"error": {"message": "Model missing"}}))
    assert not_found_err.value.status_code == 503


def test_ai_create_requires_confirmation_before_saving(
    client: TestClient, user_a_headers: dict[str, str]
) -> None:
    plan = AIStructuredPlan(
        intent=AIIntent.CREATE_TASKS,
        assistant_message="I extracted 2 tasks for your review.",
        requires_confirmation=False,  # Orchestrator must override to True
        proposed_tasks=[
            AIProposedTask(title="Finish React project", priority="high"),
            AIProposedTask(title="Learn Docker", priority="medium"),
        ],
    )
    app.dependency_overrides[get_ai_provider] = lambda: _StubAIProvider(plan=plan)

    chat = client.post(
        "/api/v1/ai/chat",
        json={"message": "Finish React project and learn Docker"},
        headers=user_a_headers,
    )
    assert chat.status_code == 200
    body = chat.json()
    assert body["requires_confirmation"] is True
    assert len(body["proposed_tasks"]) == 2

    # Nothing written to DB until /ai/confirm
    assert client.get("/api/v1/tasks", headers=user_a_headers).json()["total"] == 0

    confirm = client.post(
        "/api/v1/ai/confirm",
        json={
            "conversation_id": body["conversation_id"],
            "create_tasks": body["proposed_tasks"],
        },
        headers=user_a_headers,
    )
    assert confirm.status_code == 200
    assert len(confirm.json()["created_tasks"]) == 2
    assert client.get("/api/v1/tasks", headers=user_a_headers).json()["total"] == 2


def test_ai_list_prioritize_and_hallucinated_id_filtering(
    client: TestClient, user_a_headers: dict[str, str]
) -> None:
    t1 = client.post(
        "/api/v1/tasks",
        json={"title": "Interview Prep", "priority": "high"},
        headers=user_a_headers,
    ).json()
    t2 = client.post(
        "/api/v1/tasks",
        json={"title": "Read Docs", "priority": "low", "status": "completed"},
        headers=user_a_headers,
    ).json()

    # list_tasks returns only pending tasks from real DB
    app.dependency_overrides[get_ai_provider] = lambda: _StubAIProvider(
        plan=AIStructuredPlan(
            intent=AIIntent.LIST_TASKS,
            assistant_message="Here are your pending tasks.",
            task_filter=AITaskFilter(status="pending"),
        )
    )
    listed = client.post(
        "/api/v1/ai/chat",
        json={"message": "Show all my pending tasks"},
        headers=user_a_headers,
    ).json()
    assert len(listed["matched_tasks"]) == 1
    assert listed["matched_tasks"][0]["id"] == t1["id"]

    # prioritize_tasks ignores hallucinated IDs & completed tasks
    app.dependency_overrides[get_ai_provider] = lambda: _StubAIProvider(
        plan=AIStructuredPlan(
            intent=AIIntent.PRIORITIZE_TASKS,
            assistant_message="Focus on Interview Prep first.",
            prioritized_task_ids=[99999, t2["id"], t1["id"]],
        )
    )
    prio = client.post(
        "/api/v1/ai/chat",
        json={"message": "Which tasks should I complete first?"},
        headers=user_a_headers,
    ).json()
    assert [t["id"] for t in prio["matched_tasks"]] == [t1["id"]]

    # update & delete proposals strip hallucinated IDs and enrich real title
    app.dependency_overrides[get_ai_provider] = lambda: _StubAIProvider(
        plan=AIStructuredPlan(
            intent=AIIntent.DELETE_TASKS,
            assistant_message="Confirm deletion?",
            proposed_updates=[AIProposedTaskUpdate(task_id=88888, status="completed")],
            proposed_deletes=[
                AIProposedTaskDelete(task_id=t1["id"], title="Wrong Title"),
                AIProposedTaskDelete(task_id=77777, title="Ghost Task"),
            ],
        )
    )
    delete_chat = client.post(
        "/api/v1/ai/chat",
        json={"message": "Delete Interview Prep"},
        headers=user_a_headers,
    ).json()
    assert delete_chat["requires_confirmation"] is True
    assert delete_chat["proposed_updates"] == []
    assert len(delete_chat["proposed_deletes"]) == 1
    assert delete_chat["proposed_deletes"][0]["task_id"] == t1["id"]
    assert delete_chat["proposed_deletes"][0]["title"] == "Interview Prep"


def test_ai_chat_handles_provider_errors_and_empty_confirm(
    client: TestClient, user_a_headers: dict[str, str]
) -> None:
    app.dependency_overrides[get_ai_provider] = lambda: _StubAIProvider(
        error=AIRateLimitError("Rate limit hit")
    )
    resp = client.post(
        "/api/v1/ai/chat",
        json={"message": "Create task"},
        headers=user_a_headers,
    )
    assert resp.status_code == 429

    empty_confirm = client.post(
        "/api/v1/ai/confirm",
        json={},
        headers=user_a_headers,
    )
    assert empty_confirm.status_code == 400


class _FakeModels:
    """Fake genai `client.models` that replays scripted errors per model."""

    def __init__(self, script: dict[str, list[Exception | None]]) -> None:
        self.script = script
        self.calls: list[str] = []

    def generate_content(self, *, model, contents, config):
        self.calls.append(model)
        outcome = self.script[model].pop(0)
        if outcome is not None:
            raise outcome
        return SimpleNamespace(
            candidates=[],
            text='{"intent": "general_reply", "assistant_message": "Hi"}',
        )


def _provider_with_fake_client(monkeypatch, script, fallbacks):
    monkeypatch.setattr("app.ai.gemini_provider.time.sleep", lambda _s: None)
    provider = GeminiProvider(api_key="dummy-non-placeholder-key", model="main-model")
    provider.models = ["main-model", *fallbacks]
    provider.max_retries = 2
    fake = _FakeModels(script)
    monkeypatch.setattr(provider, "_get_client", lambda: SimpleNamespace(models=fake))
    return provider, fake


def _ask(provider):
    return provider.generate_plan(
        user_message="hi", user_timezone="UTC", existing_tasks=[], conversation_history=[]
    )


def _api_error(code: int) -> errors.APIError:
    return errors.APIError(code, {"error": {"message": f"status {code}"}})


def test_gemini_retries_503_then_succeeds_on_same_model(monkeypatch) -> None:
    provider, fake = _provider_with_fake_client(
        monkeypatch, {"main-model": [_api_error(503), None]}, fallbacks=[]
    )
    assert _ask(provider).intent == AIIntent.GENERAL_REPLY
    assert fake.calls == ["main-model", "main-model"]


def test_gemini_falls_back_to_next_model_when_main_stays_busy(monkeypatch) -> None:
    provider, fake = _provider_with_fake_client(
        monkeypatch,
        {"main-model": [_api_error(503)] * 3, "backup-model": [None]},
        fallbacks=["backup-model"],
    )
    assert _ask(provider).intent == AIIntent.GENERAL_REPLY
    assert fake.calls == ["main-model"] * 3 + ["backup-model"]


def test_gemini_skips_retries_on_quota_and_fails_fast_on_bad_key(monkeypatch) -> None:
    provider, fake = _provider_with_fake_client(
        monkeypatch,
        {"main-model": [_api_error(429)], "backup-model": [_api_error(403)]},
        fallbacks=["backup-model"],
    )
    with pytest.raises(AIConfigurationError):
        _ask(provider)
    assert fake.calls == ["main-model", "backup-model"]


def test_gemini_reports_busy_when_every_model_is_overloaded(monkeypatch) -> None:
    provider, fake = _provider_with_fake_client(
        monkeypatch,
        {"main-model": [_api_error(503)] * 3, "backup-model": [_api_error(503)] * 3},
        fallbacks=["backup-model"],
    )
    with pytest.raises(Exception) as exc_info:
        _ask(provider)
    assert getattr(exc_info.value, "status_code", None) == 503
    assert len(fake.calls) == 6
