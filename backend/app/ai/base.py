from abc import ABC, abstractmethod
from typing import Any

from app.schemas.ai import AIStructuredPlan


class AIProviderError(Exception):
    """Base error raised by AI providers."""

    status_code: int = 502

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        if status_code is not None:
            self.status_code = status_code


class AIConfigurationError(AIProviderError):
    status_code = 503


class AIRateLimitError(AIProviderError):
    status_code = 429


class AITimeoutError(AIProviderError):
    status_code = 504


class AITokenLimitError(AIProviderError):
    status_code = 502


class AIResponseFormatError(AIProviderError):
    status_code = 502


class AIProvider(ABC):
    """Abstract interface so different LLM providers can be plugged in interchangeably."""

    @abstractmethod
    def generate_plan(
        self,
        *,
        user_message: str,
        user_timezone: str,
        existing_tasks: list[dict[str, Any]],
        conversation_history: list[dict[str, str]],
    ) -> AIStructuredPlan:
        """Convert natural language + user context into a validated AIStructuredPlan."""
