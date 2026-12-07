from datetime import datetime, timedelta, timezone
from typing import Any
import jwt
from jwt import InvalidTokenError
from pwdlib import PasswordHash

from app.config import get_settings

# Argon2id password hasher (recommended modern algorithm, no 72-byte limit like bcrypt)
password_hasher = PasswordHash.recommended()


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2."""
    return password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored Argon2 hash."""
    return password_hasher.verify(plain_password, hashed_password)


def create_access_token(user_id: int, email: str) -> str:
    """Create a signed JWT access token identifying the authenticated user."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.access_token_expire_minutes)

    payload: dict[str, Any] = {
        "sub": str(user_id),
        "email": email,
        "type": "access",
        "iat": now,
        "exp": expires_at,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    """Verify signature & expiration of a JWT access token and return its claims."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
    except InvalidTokenError as exc:
        raise ValueError("Invalid or expired authentication token") from exc

    if payload.get("type") != "access" or not payload.get("sub"):
        raise ValueError("Invalid authentication token payload")

    return payload
