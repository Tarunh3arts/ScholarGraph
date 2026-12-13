from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    GROQ_API_KEY: Optional[str] = None
    PRIMARY_MODEL: str = "groq/llama-3.3-70b-versatile"
    FAST_MODEL: str = "groq/llama-3.1-8b-instant"
    OLLAMA_BASE_URL: Optional[str] = None
    SEMANTIC_SCHOLAR_API_KEY: Optional[str] = None
    SQLITE_DB_PATH: str = "scholargraph.db"
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    FRONTEND_ORIGIN: str = "http://localhost:3000"

    @property
    def has_live_llm(self) -> bool:
        has_groq = bool(self.GROQ_API_KEY and self.GROQ_API_KEY != "your_groq_api_key_here")
        has_ollama = bool(self.OLLAMA_BASE_URL and self.PRIMARY_MODEL.startswith("ollama/"))
        return has_groq or has_ollama


settings = Settings()
