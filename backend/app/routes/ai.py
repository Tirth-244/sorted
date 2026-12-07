from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.ai import orchestrator
from app.ai.base import AIProvider, AIProviderError
from app.ai.gemini_provider import GeminiProvider
from app.database import get_db
from app.models.user import User
from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AIConfirmRequest,
    AIConfirmResponse,
    ConversationDetailResponse,
    ConversationSummaryResponse,
)
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/v1/ai", tags=["AI Assistant"])


def get_ai_provider() -> AIProvider:
    """FastAPI dependency returning the active AI provider (easily overridden in tests)."""
    return GeminiProvider()


@router.post("/chat", response_model=AIChatResponse, status_code=status.HTTP_200_OK)
def chat_with_assistant(
    payload: AIChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: AIProvider = Depends(get_ai_provider),
) -> AIChatResponse:
    """Interpret natural-language instructions via AI without unconfirmed database writes."""
    try:
        return orchestrator.process_chat_message(db, current_user.id, payload, provider)
    except AIProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc


@router.post("/confirm", response_model=AIConfirmResponse, status_code=status.HTTP_200_OK)
def confirm_assistant_actions(
    payload: AIConfirmRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AIConfirmResponse:
    """Execute user-approved task creations, updates, or deletions."""
    return orchestrator.confirm_ai_actions(db, current_user.id, payload)


@router.get(
    "/conversations",
    response_model=list[ConversationSummaryResponse],
    status_code=status.HTTP_200_OK,
)
def list_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List recent AI conversations for the authenticated user."""
    return orchestrator.list_conversations(db, current_user.id)


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationDetailResponse,
    status_code=status.HTTP_200_OK,
)
def get_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Fetch a single conversation and its messages for the authenticated user."""
    return orchestrator.get_conversation_detail(db, current_user.id, conversation_id)
