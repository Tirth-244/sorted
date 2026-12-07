from pydantic import BaseModel

from app.schemas.task import TaskResponse


class DashboardSummaryResponse(BaseModel):
    """Aggregated task statistics and highlights for the dashboard."""

    total_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    completed_tasks: int
    overdue_tasks: int
    high_priority_tasks: int
    upcoming_deadlines: list[TaskResponse]
    recent_activity: list[TaskResponse]
