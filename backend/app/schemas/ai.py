from datetime import datetime
from enum import Enum
from typing import Any
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.chat import MessageRole
from app.models.task import TaskPriority, TaskStatus
from app.schemas.task import TaskResponse


class AIIntent(str, Enum):
    CREATE_TASKS = "create_tasks"
    LIST_TASKS = "list_tasks"
    PRIORITIZE_TASKS = "prioritize_tasks"
    UPDATE_TASKS = "update_tasks"
    DELETE_TASKS = "delete_tasks"
    CLARIFY = "clarify"
    GENERAL_REPLY = "general_reply"


class AIProposedTask(BaseModel):
    """Structured task candidate extracted by the AI for user review."""

    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    priority: TaskPriority = TaskPriority.MEDIUM
    due_date: datetime | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Proposed task title cannot be blank")
        return cleaned


class AIProposedTaskUpdate(BaseModel):
    """Structured task modification proposed by the AI for an existing task ID."""

    task_id: int = Field(..., ge=1)
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    due_date: datetime | None = None


class AIProposedTaskDelete(BaseModel):
    """Structured task deletion proposal requiring explicit user confirmation."""

    task_id: int = Field(..., ge=1)
    title: str | None = Field(default=None, max_length=200)
    reason: str | None = Field(default=None, max_length=300)


class AITaskFilter(BaseModel):
    """Safe read-only filter parameters produced by the AI for querying tasks."""

    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    overdue_only: bool = False
    search: str | None = Field(default=None, max_length=100)


class AIStructuredPlan(BaseModel):
    """Validated JSON schema that every AI provider must return."""

    intent: AIIntent
    assistant_message: str = Field(..., min_length=1, max_length=2000)
    clarification_question: str | None = Field(default=None, max_length=500)
    requires_confirmation: bool = False
    proposed_tasks: list[AIProposedTask] = Field(default_factory=list, max_length=20)
    proposed_updates: list[AIProposedTaskUpdate] = Field(default_factory=list, max_length=20)
    proposed_deletes: list[AIProposedTaskDelete] = Field(default_factory=list, max_length=20)
    task_filter: AITaskFilter | None = None
    prioritized_task_ids: list[int] = Field(default_factory=list, max_length=50)


class AIChatRequest(BaseModel):
    """User message sent to the AI assistant."""

    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: int | None = Field(default=None, ge=1)
    timezone: str = Field(default="UTC", max_length=64)

    @field_validator("message")
    @classmethod
    def clean_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be blank")
        return cleaned


class AIChatResponse(BaseModel):
    """Structured AI response returned to the frontend."""

    conversation_id: int
    message_id: int
    intent: AIIntent
    assistant_message: str
    clarification_question: str | None = None
    requires_confirmation: bool = False
    proposed_tasks: list[AIProposedTask] = Field(default_factory=list)
    proposed_updates: list[AIProposedTaskUpdate] = Field(default_factory=list)
    proposed_deletes: list[AIProposedTaskDelete] = Field(default_factory=list)
    matched_tasks: list[TaskResponse] = Field(default_factory=list)


class AIConfirmRequest(BaseModel):
    """User-approved AI actions submitted for backend execution."""

    conversation_id: int | None = Field(default=None, ge=1)
    create_tasks: list[AIProposedTask] = Field(default_factory=list, max_length=20)
    update_tasks: list[AIProposedTaskUpdate] = Field(default_factory=list, max_length=20)
    delete_task_ids: list[int] = Field(default_factory=list, max_length=20)


class AIConfirmResponse(BaseModel):
    """Backend-confirmed result after executing approved AI actions."""

    created_tasks: list[TaskResponse] = Field(default_factory=list)
    updated_tasks: list[TaskResponse] = Field(default_factory=list)
    deleted_task_ids: list[int] = Field(default_factory=list)
    message: str


class ChatMessageResponse(BaseModel):
    """Persisted conversation message."""

    id: int
    conversation_id: int
    role: MessageRole
    content: str
    structured_payload: dict[str, Any] | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationSummaryResponse(BaseModel):
    """Summary metadata for a user's AI conversation."""

    id: int
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConversationDetailResponse(ConversationSummaryResponse):
    """Conversation with ordered message history."""

    messages: list[ChatMessageResponse] = Field(default_factory=list)
