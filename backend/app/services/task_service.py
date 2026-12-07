from datetime import datetime, timezone
from typing import Literal
from fastapi import HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.models.task import Task, TaskPriority, TaskStatus
from app.schemas.task import TaskCreate, TaskUpdate

SortField = Literal["created_at", "updated_at", "due_date", "priority"]
SortOrder = Literal["asc", "desc"]


def _get_owned_task(db: Session, user_id: int, task_id: int) -> Task:
    """Fetch a task only if it belongs to `user_id`, otherwise raise 404."""
    task = db.scalar(
        select(Task).where(Task.id == task_id, Task.user_id == user_id)
    )
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found",
        )
    return task


def _apply_status(task: Task, new_status: TaskStatus) -> None:
    """Update task status and keep `completed_at` consistent."""
    task.status = new_status
    if new_status == TaskStatus.COMPLETED:
        if task.completed_at is None:
            task.completed_at = datetime.now(timezone.utc)
    else:
        task.completed_at = None


def create_task(db: Session, user_id: int, payload: TaskCreate) -> Task:
    """Create a new task owned by `user_id`."""
    task = Task(
        user_id=user_id,
        title=payload.title,
        description=payload.description,
        priority=payload.priority,
        due_date=payload.due_date,
    )
    _apply_status(task, payload.status)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def list_tasks(
    db: Session,
    user_id: int,
    *,
    status_filter: TaskStatus | None = None,
    priority_filter: TaskPriority | None = None,
    search: str | None = None,
    overdue_only: bool = False,
    sort_by: SortField = "created_at",
    sort_order: SortOrder = "desc",
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[Task], int]:
    """List tasks owned by `user_id` with filtering, search, sorting, and pagination."""
    conditions = [Task.user_id == user_id]

    if status_filter is not None:
        conditions.append(Task.status == status_filter)
    if priority_filter is not None:
        conditions.append(Task.priority == priority_filter)
    if search:
        term = f"%{search.strip()}%"
        conditions.append(
            or_(Task.title.ilike(term), Task.description.ilike(term))
        )
    if overdue_only:
        now = datetime.now(timezone.utc)
        conditions.append(Task.status != TaskStatus.COMPLETED)
        conditions.append(Task.due_date.is_not(None))
        conditions.append(Task.due_date < now)

    total = db.scalar(select(func.count(Task.id)).where(*conditions)) or 0

    priority_rank = case(
        {
            TaskPriority.HIGH: 3,
            TaskPriority.MEDIUM: 2,
            TaskPriority.LOW: 1,
        },
        value=Task.priority,
    )
    sort_columns = {
        "created_at": Task.created_at,
        "updated_at": Task.updated_at,
        "due_date": Task.due_date,
        "priority": priority_rank,
    }
    column = sort_columns[sort_by]
    order_expr = column.asc() if sort_order == "asc" else column.desc()
    if sort_by == "due_date":
        order_expr = order_expr.nullslast()

    items = list(
        db.scalars(
            select(Task)
            .where(*conditions)
            .order_by(order_expr, Task.id.desc())
            .limit(limit)
            .offset(offset)
        ).all()
    )
    return items, total


def get_task(db: Session, user_id: int, task_id: int) -> Task:
    """Return a single task owned by `user_id`."""
    return _get_owned_task(db, user_id, task_id)


def update_task(
    db: Session, user_id: int, task_id: int, payload: TaskUpdate
) -> Task:
    """Update fields explicitly provided on `payload` for an owned task."""
    task = _get_owned_task(db, user_id, task_id)
    provided = payload.model_fields_set

    if "title" in provided and payload.title is not None:
        task.title = payload.title
    if "description" in provided:
        task.description = payload.description
    if "priority" in provided and payload.priority is not None:
        task.priority = payload.priority
    if "due_date" in provided:
        task.due_date = payload.due_date
    if "status" in provided and payload.status is not None:
        _apply_status(task, payload.status)

    db.commit()
    db.refresh(task)
    return task


def complete_task(db: Session, user_id: int, task_id: int) -> Task:
    """Mark an owned task as completed."""
    task = _get_owned_task(db, user_id, task_id)
    _apply_status(task, TaskStatus.COMPLETED)
    db.commit()
    db.refresh(task)
    return task


def delete_task(db: Session, user_id: int, task_id: int) -> None:
    """Delete an owned task."""
    task = _get_owned_task(db, user_id, task_id)
    db.delete(task)
    db.commit()
