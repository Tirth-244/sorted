from fastapi.testclient import TestClient

from app.ai.base import AIProvider
from app.main import app
from app.routes.ai import get_ai_provider
from app.schemas.ai import AIIntent, AIStructuredPlan


class _SimpleReplyProvider(AIProvider):
    def generate_plan(self, **kwargs) -> AIStructuredPlan:
        return AIStructuredPlan(
            intent=AIIntent.GENERAL_REPLY,
            assistant_message="Hello! How can I help with your tasks?",
        )


def test_user_cannot_access_or_modify_another_users_tasks(
    client: TestClient,
    user_a_headers: dict[str, str],
    user_b_headers: dict[str, str],
) -> None:
    created = client.post(
        "/api/v1/tasks",
        json={"title": "Alice Private Task", "priority": "high"},
        headers=user_a_headers,
    )
    assert created.status_code == 201
    task_id = created.json()["id"]

    # Bob sees zero tasks and zero dashboard metrics
    bob_list = client.get("/api/v1/tasks", headers=user_b_headers)
    assert bob_list.status_code == 200
    assert bob_list.json()["total"] == 0

    bob_dash = client.get("/api/v1/dashboard/summary", headers=user_b_headers)
    assert bob_dash.status_code == 200
    assert bob_dash.json()["total_tasks"] == 0

    # Bob receives 404 on every direct task endpoint targeting Alice's task
    assert (
        client.get(f"/api/v1/tasks/{task_id}", headers=user_b_headers).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/tasks/{task_id}",
            json={"title": "Tampered"},
            headers=user_b_headers,
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/v1/tasks/{task_id}/complete", headers=user_b_headers
        ).status_code
        == 404
    )
    assert (
        client.delete(f"/api/v1/tasks/{task_id}", headers=user_b_headers).status_code
        == 404
    )

    # Bob cannot confirm an AI update or delete against Alice's task
    assert (
        client.post(
            "/api/v1/ai/confirm",
            json={"delete_task_ids": [task_id]},
            headers=user_b_headers,
        ).status_code
        == 404
    )

    # Alice's task remains intact
    alice_task = client.get(f"/api/v1/tasks/{task_id}", headers=user_a_headers)
    assert alice_task.status_code == 200
    assert alice_task.json()["title"] == "Alice Private Task"


def test_user_cannot_access_another_users_ai_conversation(
    client: TestClient,
    user_a_headers: dict[str, str],
    user_b_headers: dict[str, str],
) -> None:
    app.dependency_overrides[get_ai_provider] = lambda: _SimpleReplyProvider()
    chat = client.post(
        "/api/v1/ai/chat",
        json={"message": "Hello assistant"},
        headers=user_a_headers,
    )
    assert chat.status_code == 200
    conv_id = chat.json()["conversation_id"]

    # Bob sees no conversations and gets 404 on Alice's conversation ID
    assert client.get("/api/v1/ai/conversations", headers=user_b_headers).json() == []
    assert (
        client.get(
            f"/api/v1/ai/conversations/{conv_id}", headers=user_b_headers
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/ai/chat",
            json={"message": "Hijack thread", "conversation_id": conv_id},
            headers=user_b_headers,
        ).status_code
        == 404
    )
