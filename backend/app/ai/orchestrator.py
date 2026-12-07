from typing import Any
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.base import AIProvider
from app.models.chat import ChatMessage, Conversation, MessageRole
from app.models.task import Task, TaskStatus
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIConfirmRequest,
    AIConfirmResponse,
    AIIntent,
    AIProposedTaskDelete,
    AIProposedTaskUpdate,
    AIStructuredPlan,
)
from app.schemas.task import TaskCreate, TaskResponse, TaskUpdate
from app.services import task_service


def _get_owned_conversation(
    db: Session, user_id: int, conversation_id: int
) -> Conversation:
    """Return a conversation only if it belongs to `user_id`, else raise 404."""
    conversation = db.scalar(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user_id,
        )
    )
    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found",
        )
    return conversation


def _serialize_task_for_prompt(task: Task) -> dict[str, Any]:
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "priority": task.priority.value,
        "status": task.status.value,
        "due_date": task.due_date.isoformat() if task.due_date else None,
    }


def _resolve_matched_tasks(
    db: Session,
    user_id: int,
    plan: AIStructuredPlan,
    owned_by_id: dict[int, Task],
) -> list[TaskResponse]:
    """Attach real, verified database tasks corresponding to the AI plan."""
    if plan.intent == AIIntent.LIST_TASKS:
        f = plan.task_filter
        tasks, _ = task_service.list_tasks(
            db,
            user_id,
            status_filter=f.status if f else None,
            priority_filter=f.priority if f else None,
            search=f.search if f else None,
            overdue_only=f.overdue_only if f else False,
            sort_by="due_date",
            sort_order="asc",
            limit=25,
        )
        return [TaskResponse.model_validate(t) for t in tasks]

    if plan.intent == AIIntent.PRIORITIZE_TASKS:
        ordered: list[Task] = []
        seen_ids: set[int] = set()
        for task_id in plan.prioritized_task_ids:
            task = owned_by_id.get(task_id)
            if task and task.status != TaskStatus.COMPLETED and task.id not in seen_ids:
                ordered.append(task)
                seen_ids.add(task.id)
        if not ordered:
            ordered = [
                t for t in owned_by_id.values() if t.status != TaskStatus.COMPLETED
            ]
        return [TaskResponse.model_validate(t) for t in ordered]

    referenced_ids = [u.task_id for u in plan.proposed_updates] + [
        d.task_id for d in plan.proposed_deletes
    ]
    matched: list[TaskResponse] = []
    seen: set[int] = set()
    for task_id in referenced_ids:
        if task_id in owned_by_id and task_id not in seen:
            matched.append(TaskResponse.model_validate(owned_by_id[task_id]))
            seen.add(task_id)
    return matched


def _sanitize_plan_references(
    plan: AIStructuredPlan, owned_by_id: dict[int, Task]
) -> tuple[list[AIProposedTaskUpdate], list[AIProposedTaskDelete]]:
    """Strip any task IDs that do not belong to the authenticated user."""
    valid_updates = [
        upd for upd in plan.proposed_updates if upd.task_id in owned_by_id
    ]
    valid_deletes = [
        AIProposedTaskDelete(
            task_id=d.task_id,
            title=owned_by_id[d.task_id].title,
            reason=d.reason,
        )
        for d in plan.proposed_deletes
        if d.task_id in owned_by_id
    ]
    return valid_updates, valid_deletes


def process_chat_message(
    db: Session,
    user_id: int,
    payload: AIChatRequest,
    provider: AIProvider,
) -> AIChatResponse:
    """Process a natural-language user instruction via AIProvider without unconfirmed writes."""
    conversation: Conversation | None = None
    history_rows: list[ChatMessage] = []

    if payload.conversation_id is not None:
        conversation = _get_owned_conversation(db, user_id, payload.conversation_id)
        history_rows = list(
            db.scalars(
                select(ChatMessage)
                .where(
                    ChatMessage.conversation_id == conversation.id,
                    ChatMessage.user_id == user_id,
                )
                .order_by(ChatMessage.created_at.asc())
            ).all()
        )

    existing_tasks, _ = task_service.list_tasks(
        db, user_id, sort_by="due_date", sort_order="asc", limit=50
    )
    owned_by_id = {task.id: task for task in existing_tasks}

    plan = provider.generate_plan(
        user_message=payload.message,
        user_timezone=payload.timezone,
        existing_tasks=[_serialize_task_for_prompt(t) for t in existing_tasks],
        conversation_history=[
            {"role": row.role.value, "content": row.content} for row in history_rows[-8:]
        ],
    )

    valid_updates, valid_deletes = _sanitize_plan_references(plan, owned_by_id)
    has_mutations = bool(plan.proposed_tasks or valid_updates or valid_deletes)
    requires_confirmation = plan.requires_confirmation or has_mutations
    matched_tasks = _resolve_matched_tasks(db, user_id, plan, owned_by_id)

    # Persist conversation and messages only after AI output passes validation
    if conversation is None:
        title = payload.message[:60] + ("..." if len(payload.message) > 60 else "")
        conversation = Conversation(user_id=user_id, title=title)
        db.add(conversation)
        db.flush()

    user_msg = ChatMessage(
        conversation_id=conversation.id,
        user_id=user_id,
        role=MessageRole.USER,
        content=payload.message,
    )
    db.add(user_msg)

    structured_payload = {
        "intent": plan.intent.value,
        "clarification_question": plan.clarification_question,
        "requires_confirmation": requires_confirmation,
        "proposed_tasks": [t.model_dump(mode="json") for t in plan.proposed_tasks],
        "proposed_updates": [u.model_dump(mode="json") for u in valid_updates],
        "proposed_deletes": [d.model_dump(mode="json") for d in valid_deletes],
        "matched_tasks": [t.model_dump(mode="json") for t in matched_tasks],
    }
    assistant_msg = ChatMessage(
        conversation_id=conversation.id,
        user_id=user_id,
        role=MessageRole.ASSISTANT,
        content=plan.assistant_message,
        structured_payload=structured_payload,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return AIChatResponse(
        conversation_id=conversation.id,
        message_id=assistant_msg.id,
        intent=plan.intent,
        assistant_message=plan.assistant_message,
        clarification_question=plan.clarification_question,
        requires_confirmation=requires_confirmation,
        proposed_tasks=plan.proposed_tasks,
        proposed_updates=valid_updates,
        proposed_deletes=valid_deletes,
        matched_tasks=matched_tasks,
    )


def confirm_ai_actions(
    db: Session, user_id: int, payload: AIConfirmRequest
) -> AIConfirmResponse:
    """Execute user-approved task mutations strictly through validated task_service."""
    if not (payload.create_tasks or payload.update_tasks or payload.delete_task_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No task actions were provided to confirm",
        )

    conversation: Conversation | None = None
    if payload.conversation_id is not None:
        conversation = _get_owned_conversation(db, user_id, payload.conversation_id)

    created: list[TaskResponse] = []
    for item in payload.create_tasks:
        task = task_service.create_task(
            db,
            user_id,
            TaskCreate(
                title=item.title,
                description=item.description,
                priority=item.priority,
                due_date=item.due_date,
            ),
        )
        created.append(TaskResponse.model_validate(task))

    updated: list[TaskResponse] = []
    for upd in payload.update_tasks:
        update_kwargs: dict[str, Any] = {}
        if upd.title is not None:
            update_kwargs["title"] = upd.title
        if upd.description is not None:
            update_kwargs["description"] = upd.description
        if upd.priority is not None:
            update_kwargs["priority"] = upd.priority
        if upd.status is not None:
            update_kwargs["status"] = upd.status
        if upd.due_date is not None:
            update_kwargs["due_date"] = upd.due_date
        task = task_service.update_task(
            db, user_id, upd.task_id, TaskUpdate(**update_kwargs)
        )
        updated.append(TaskResponse.model_validate(task))

    deleted_ids: list[int] = []
    for task_id in payload.delete_task_ids:
        task_service.delete_task(db, user_id, task_id)
        deleted_ids.append(task_id)

    parts: list[str] = []
    if created:
        parts.append(f"created {len(created)} task(s)")
    if updated:
        parts.append(f"updated {len(updated)} task(s)")
    if deleted_ids:
        parts.append(f"deleted {len(deleted_ids)} task(s)")
    summary = "Confirmed and " + ", ".join(parts) + "."

    if conversation is not None:
        db.add(
            ChatMessage(
                conversation_id=conversation.id,
                user_id=user_id,
                role=MessageRole.ASSISTANT,
                content=summary,
            )
        )
        db.commit()

    return AIConfirmResponse(
        created_tasks=created,
        updated_tasks=updated,
        deleted_task_ids=deleted_ids,
        message=summary,
    )


def list_conversations(db: Session, user_id: int) -> list[Conversation]:
    """List conversations belonging to `user_id`, most recent first."""
    return list(
        db.scalars(
            select(Conversation)
            .where(Conversation.user_id == user_id)
            .order_by(Conversation.updated_at.desc(), Conversation.id.desc())
            .limit(30)
        ).all()
    )


def get_conversation_detail(
    db: Session, user_id: int, conversation_id: int
) -> Conversation:
    """Fetch an owned conversation and its ordered messages."""
    return _get_owned_conversation(db, user_id, conversation_id)
