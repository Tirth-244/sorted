from datetime import datetime, timezone
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.task import Task, TaskPriority, TaskStatus
from app.schemas.dashboard import DashboardSummaryResponse
from app.schemas.task import TaskResponse


def get_dashboard_summary(db: Session, user_id: int) -> DashboardSummaryResponse:
    """Compute dashboard counts, upcoming deadlines, and recent task activity for `user_id`."""
    now = datetime.now(timezone.utc)

    counts = db.execute(
        select(
            func.count(Task.id).label("total"),
            func.coalesce(
                func.sum(case((Task.status == TaskStatus.PENDING, 1), else_=0)), 0
            ).label("pending"),
            func.coalesce(
                func.sum(case((Task.status == TaskStatus.IN_PROGRESS, 1), else_=0)), 0
            ).label("in_progress"),
            func.coalesce(
                func.sum(case((Task.status == TaskStatus.COMPLETED, 1), else_=0)), 0
            ).label("completed"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (Task.status != TaskStatus.COMPLETED)
                            & (Task.due_date.is_not(None))
                            & (Task.due_date < now),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("overdue"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            (Task.status != TaskStatus.COMPLETED)
                            & (Task.priority == TaskPriority.HIGH),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("high_priority"),
        ).where(Task.user_id == user_id)
    ).one()

    upcoming = list(
        db.scalars(
            select(Task)
            .where(
                Task.user_id == user_id,
                Task.status != TaskStatus.COMPLETED,
                Task.due_date.is_not(None),
                Task.due_date >= now,
            )
            .order_by(Task.due_date.asc())
            .limit(5)
        ).all()
    )

    recent = list(
        db.scalars(
            select(Task)
            .where(Task.user_id == user_id)
            .order_by(Task.updated_at.desc(), Task.id.desc())
            .limit(5)
        ).all()
    )

    return DashboardSummaryResponse(
        total_tasks=int(counts.total),
        pending_tasks=int(counts.pending),
        in_progress_tasks=int(counts.in_progress),
        completed_tasks=int(counts.completed),
        overdue_tasks=int(counts.overdue),
        high_priority_tasks=int(counts.high_priority),
        upcoming_deadlines=[TaskResponse.model_validate(t) for t in upcoming],
        recent_activity=[TaskResponse.model_validate(t) for t in recent],
    )
