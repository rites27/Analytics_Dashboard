"""Application configuration settings."""

import os
from pathlib import Path


class Settings:
    """Base application settings."""

    APP_NAME: str = "InsightHub"
    VERSION: str = "0.1.0"
    API_PREFIX: str = "/api"
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    RELOAD: bool = os.getenv("RELOAD", "false").lower() == "true"
    MAX_UPLOAD_SIZE_BYTES: int = int(
        os.getenv("MAX_UPLOAD_SIZE_BYTES", str(10 * 1024 * 1024))
    )
    DATASET_TTL_SECONDS: int = int(os.getenv("DATASET_TTL_SECONDS", "1800"))
    MAX_CACHED_DATASETS: int = int(os.getenv("MAX_CACHED_DATASETS", "50"))
    MAX_CACHE_MEMORY_BYTES: int = int(
        os.getenv("MAX_CACHE_MEMORY_BYTES", str(200 * 1024 * 1024))
    )
    ALLOWED_UPLOAD_EXTENSIONS: tuple[str, ...] = (".csv", ".xlsx")
    SAMPLE_DATASET_PATH: Path = (
        Path(__file__).resolve().parents[2] / "data" / "sample_sales.csv"
    )
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]


settings = Settings()
