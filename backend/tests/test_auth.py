from fastapi.testclient import TestClient


def test_register_success_normalizes_email_and_hides_password(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "  Alice@Example.COM ",
            "full_name": " Alice Smith ",
            "password": "StrongPassword123",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "alice@example.com"
    assert data["full_name"] == "Alice Smith"
    assert "hashed_password" not in data
    assert "password" not in data


def test_register_duplicate_email_returns_409(client: TestClient) -> None:
    payload = {
        "email": "dup@example.com",
        "full_name": "First User",
        "password": "StrongPassword123",
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    second = client.post("/api/v1/auth/register", json=payload)
    assert second.status_code == 409


def test_register_short_password_returns_422(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "short@example.com", "full_name": "Short", "password": "123"},
    )
    assert response.status_code == 422


def test_login_and_me_flow(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "login@example.com",
            "full_name": "Login User",
            "password": "StrongPassword123",
        },
    )
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "login@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "login@example.com", "password": "StrongPassword123"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    unauth_me = client.get("/api/v1/auth/me")
    assert unauth_me.status_code == 401

    invalid_me = client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer not-a-real-jwt"}
    )
    assert invalid_me.status_code == 401

    auth_me = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert auth_me.status_code == 200
    assert auth_me.json()["email"] == "login@example.com"

    logout = client.post(
        "/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"}
    )
    assert logout.status_code == 200
