from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import check_database_connection
from app.utils.logger import get_logger

router = APIRouter(tags=["Health"])
logger = get_logger("app.health")


@router.get("/health", status_code=status.HTTP_200_OK)
def health_check() -> dict[str, str]:
    """Liveness probe: confirms the API process is running."""
    settings = get_settings()
    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
    }


@router.get("/ready")
def readiness_check() -> JSONResponse:
    """Readiness probe: confirms required dependencies (PostgreSQL) are reachable."""
    try:
        check_database_connection()
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={"status": "ready", "checks": {"database": "ok"}},
        )
    except Exception as exc:
        logger.error("Readiness check failed: database unreachable (%s)", exc)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready", "checks": {"database": "unreachable"}},
        )
