from functools import lru_cache

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

FREE_SESSIONS_PER_MONTH = 3
"""Matches FREE_SESSIONS_PER_MONTH in the app's src/features/plans/store.ts."""


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    database_url: str
    redis_url: str
    token_secret: SecretStr = Field(min_length=32)

    anthropic_api_key: SecretStr = SecretStr("")
    ai_model: str = "claude-opus-5-5"

    revenuecat_webhook_auth: SecretStr = SecretStr("")
    revenuecat_allow_sandbox: bool = False
    """The RevenueCat entitlement that means Plus."""
    plus_entitlement: str = "plus"

    cors_origins: list[str] = []


@lru_cache
def get_settings() -> Settings:
    return Settings()
