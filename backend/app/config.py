from functools import lru_cache
import json
from pathlib import Path
from typing import Annotated
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# Resolve project root .env when running locally from backend/ or repo root
ROOT_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Application settings loaded and validated from environment variables."""

    app_name: str = "AI Task Assistant"
    environment: str = "development"
    debug: bool = False
    log_level: str = "INFO"

    database_url: str
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]

    # Authentication settings
    jwt_secret_key: str = Field(..., min_length=32)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(default=60, ge=5, le=10080)

    # AI settings
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.5-flash-lite"
    # Tried in order when the main model is overloaded (503), rate-limited (429) or unavailable (404)
    gemini_fallback_models: Annotated[list[str], NoDecode] = ["gemini-3.1-flash-lite"]
    # Extra attempts on the same model for temporary 500/503 errors before moving to the next model
    ai_max_retries: int = Field(default=2, ge=0, le=5)
    ai_timeout_seconds: int = Field(default=45, ge=5, le=120)
    ai_max_output_tokens: int = Field(default=1024, ge=128, le=8192)

    model_config = SettingsConfigDict(
        env_file=(".env", str(ROOT_ENV_PATH)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins", "gemini_fallback_models", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        """Allow comma-separated origins in .env as well as JSON lists."""
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                return json.loads(stripped)
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance so .env is parsed once per process."""
    return Settings()
