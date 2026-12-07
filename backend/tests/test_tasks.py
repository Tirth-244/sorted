from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient


def test_task_crud_and_completion_lifecycle(
    client: TestClient, user_a_headers: dict[str, str]
) -> None:
    # Blank title rejected
    bad = client.post(
        "/api/v1/tasks", json={"title": "   "}, headers=user_a_headers
    )
    assert bad.status_code == 422

    # Create
    created = client.post(
        "/api/v1/tasks",
        json={
            "title": "Learn Docker",
            "description": "Write Dockerfile and Compose",
            "priority": "high",
        },
        headers=user_a_headers,
    )
    assert created.status_code == 201
    task = created.json()
    task_id = task["id"]
    assert task["status"] == "pending"
    assert task["completed_at"] is None

    # Update status to in_progress
    updated = client.patch(
        f"/api/v1/tasks/{task_id}",
        json={"status": "in_progress", "priority": "medium"},
        headers=user_a_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "in_progress"
    assert updated.json()["priority"] == "medium"

    # Complete task -> sets completed_at
    completed = client.post(
        f"/api/v1/tasks/{task_id}/complete", headers=user_a_headers
    )
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    assert completed.json()["completed_at"] is not None

    # Reopen -> clears completed_at
    reopened = client.patch(
        f"/api/v1/tasks/{task_id}",
        json={"status": "pending"},
        headers=user_a_headers,
    )
    assert reopened.status_code == 200
    assert reopened.json()["completed_at"] is None

    # Delete
    deleted = client.delete(f"/api/v1/tasks/{task_id}", headers=user_a_headers)
    assert deleted.status_code == 204
    assert (
        client.get(f"/api/v1/tasks/{task_id}", headers=user_a_headers).status_code
        == 404
    )


def test_task_filtering_search_sorting_and_dashboard(
    client: TestClient, user_a_headers: dict[str, str]
) -> None:
    now = datetime.now(timezone.utc)
    yesterday = (now - timedelta(days=1)).isoformat()
    tomorrow = (now + timedelta(days=1)).isoformat()

    client.post(
        "/api/v1/tasks",
        json={"title": "Overdue Report", "priority": "high", "due_date": yesterday},
        headers=user_a_headers,
    )
    client.post(
        "/api/v1/tasks",
        json={"title": "Docker Lab", "priority": "low", "due_date": tomorrow},
        headers=user_a_headers,
    )
    done_resp = client.post(
        "/api/v1/tasks",
        json={"title": "Setup Git", "priority": "medium", "status": "completed"},
        headers=user_a_headers,
    )
    assert done_resp.json()["completed_at"] is not None

    # Search
    search = client.get("/api/v1/tasks?search=docker", headers=user_a_headers)
    assert search.status_code == 200
    assert search.json()["total"] == 1
    assert search.json()["items"][0]["title"] == "Docker Lab"

    # Overdue filter
    overdue = client.get("/api/v1/tasks?overdue_only=true", headers=user_a_headers)
    assert overdue.status_code == 200
    assert overdue.json()["total"] == 1
    assert overdue.json()["items"][0]["title"] == "Overdue Report"

    # Priority sort descending (high > medium > low)
    sorted_tasks = client.get(
        "/api/v1/tasks?sort_by=priority&sort_order=desc", headers=user_a_headers
    ).json()["items"]
    assert [t["priority"] for t in sorted_tasks] == ["high", "medium", "low"]

    # Dashboard summary
    summary = client.get("/api/v1/dashboard/summary", headers=user_a_headers)
    assert summary.status_code == 200
    body = summary.json()
    assert body["total_tasks"] == 3
    assert body["pending_tasks"] == 2
    assert body["completed_tasks"] == 1
    assert body["overdue_tasks"] == 1
    assert body["high_priority_tasks"] == 1
    assert len(body["upcoming_deadlines"]) == 1
    assert body["upcoming_deadlines"][0]["title"] == "Docker Lab"
    assert len(body["recent_activity"]) == 3
