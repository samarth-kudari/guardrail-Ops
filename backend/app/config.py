"""Centralized configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings with safe defaults and env-var overrides."""

    app_name: str = "Hold On - Live Scam-Call Co-Pilot"
    app_version: str = "0.1.0"

    ai_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"

    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    environment: str = "development"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    rate_limit_analyze_rpm: int = 60
    rate_limit_document_rpm: int = 10

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins cleanly without trailing slashes."""
        return [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def ai_configured(self) -> bool:
        """Return True if the selected AI provider has a non-placeholder key."""
        if self.ai_provider.lower() == "groq":
            return bool(self.groq_api_key and not self.groq_api_key.startswith("your_"))
        return bool(self.gemini_api_key and not self.gemini_api_key.startswith("your_"))


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
