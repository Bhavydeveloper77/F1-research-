from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    openf1_base_url: str = "https://api.openf1.org/v1"
    cache_dir: str = ".cache/openf1"
    cache_ttl_seconds: int = 86400
    http_timeout_seconds: float = 20.0
    frontend_origin: str = "http://localhost:3000"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def resolved_cache_dir(self) -> Path:
        return Path(self.cache_dir)


@lru_cache
def get_settings() -> Settings:
    return Settings()
