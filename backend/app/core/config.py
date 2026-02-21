from pydantic_settings import BaseSettings
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BASE_DIR / ".env"

class Settings(BaseSettings):
    PROJECT_NAME: str = "Cita Backend V2"
    API_V1_STR: str = "/api/v1"
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000", "http://localhost:5174"]
    
    # DATABASE
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "cita_db"
    POSTGRES_SERVER: str = "db"
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@db:5432/cita_db"

    # AUTH
    SECRET_KEY: str = "CHANGE_THIS_SECRET_KEY"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8 # 8 days

    # DOMAIN
    DOMAIN: str = "localhost"

    # Legacy Integration Secrets
    TWOGIS_API_KEY: str = "735f4a57-82a6-4eed-bad2-28e8b0f2b89d"
    TELEGRAM_BOT_TOKEN: str = "7634912115:AAHXvWmWqBwSK6yCoamybxkUrNLnAfpbVh4"
    RECAPTCHA_SECRET_KEY: str = "6LdpbFosAAAAAO9wWG9DhxNQprG4g532eGIxpr_R"

    # Superadmin
    SUPERADMIN_EMAIL: str = "admin"
    SUPERADMIN_PASSWORD: str = "admin123"
    SUPERADMIN_JWT_SECRET: str = "SUPERADMIN_CHANGE_THIS_SECRET"

    # ClickHouse
    CLICKHOUSE_HOST: str = "localhost"
    CLICKHOUSE_PORT: int = 8123
    CLICKHOUSE_USER: str = "default"
    CLICKHOUSE_PASSWORD: str = ""

    model_config = {"env_file": str(ENV_FILE), "extra": "ignore"}

settings = Settings()
