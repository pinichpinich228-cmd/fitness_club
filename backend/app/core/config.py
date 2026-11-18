import os
from pathlib import Path
from pydantic_settings import BaseSettings

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DEFAULT_DB_PATH = (BASE_DIR.parent / "database" / "fitness_club.db").resolve()

class Settings(BaseSettings):
    PROJECT_NAME: str = "Prime Fitness API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "super-secret-development-key-change-in-production-12345"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 часа

    DATABASE_URL: str = f"sqlite:///{DEFAULT_DB_PATH}"

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
