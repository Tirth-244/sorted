from fastapi.testclient import TestClient


def test_health_endpoint_returns_ok(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "X-Request-ID" in response.headers


def test_ready_endpoint_returns_ready_when_db_ok(
    client: TestClient, monkeypatch
) -> None:
    monkeypatch.setattr("app.routes.health.check_database_connection", lambda: True)
    response = client.get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "checks": {"database": "ok"}}


def test_ready_endpoint_returns_503_when_db_fails(
    client: TestClient, monkeypatch
) -> None:
    def _fail() -> bool:
        raise RuntimeError("DB down")

    monkeypatch.setattr("app.routes.health.check_database_connection", _fail)
    response = client.get("/ready")
    assert response.status_code == 503
    assert response.json()["status"] == "not_ready"

def test_ci_failure_demo():
    assert 1 + 1 == 3
