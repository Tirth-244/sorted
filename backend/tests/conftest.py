import os
from collections.abc import Callable, Generator
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

# Ensure tests can run even in CI environments without a .env file
os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+psycopg://postgres:postgres@localhost:5432/ai_task_assistant",
)
os.environ.setdefault(
    "JWT_SECRET_KEY",
    "test-only-secret-key-at-least-32-characters-long",
)

import app.models  # noqa: E402, F401
from app.database import Base, get_db  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402

SQLALCHEMY_TEST_DATABASE_URL = "sqlite://"

test_engine = create_engine(
    SQLALCHEMY_TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(test_engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=test_engine,
)


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    """Provide a clean database schema and session for each test function."""
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """FastAPI TestClient wired to the isolated test database session."""

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    fastapi_app.dependency_overrides[get_db] = _override_get_db
    with TestClient(fastapi_app) as test_client:
        yield test_client
    fastapi_app.dependency_overrides.clear()


@pytest.fixture
def auth_headers_factory(client: TestClient) -> Callable[[str, str, str], dict[str, str]]:
    """Register and log in a user, returning Authorization headers."""

    def _create(
        email: str = "user@example.com",
        password: str = "StrongPassword123",
        full_name: str = "Test User",
    ) -> dict[str, str]:
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": email, "full_name": full_name, "password": password},
        )
        assert reg.status_code == 201, reg.text
        login = client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        assert login.status_code == 200, login.text
        token = login.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    return _create


@pytest.fixture
def user_a_headers(
    auth_headers_factory: Callable[[str, str, str], dict[str, str]],
) -> dict[str, str]:
    return auth_headers_factory("alice@example.com", "Password123", "Alice")


@pytest.fixture
def user_b_headers(
    auth_headers_factory: Callable[[str, str, str], dict[str, str]],
) -> dict[str, str]:
    return auth_headers_factory("bob@example.com", "Password123", "Bob")
