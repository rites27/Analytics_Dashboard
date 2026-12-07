"""Demo dataset endpoint."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.services.data_processor import DataValidationError, process_sales_file
from app.services.dataset_store import store_and_summarize_dataset

router = APIRouter(tags=["demo"])


@router.get("/demo-data")
async def load_demo_dataset() -> dict[str, object]:
    """Load and process backend/data/sample_sales.csv using the standard upload pipeline."""
    sample_path = settings.SAMPLE_DATASET_PATH
    if not sample_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"message": f"Demo dataset not found at '{sample_path.name}'."},
        )

    try:
        processed = process_sales_file(sample_path)
    except DataValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=exc.to_dict(),
        ) from exc

    return store_and_summarize_dataset(processed, filename=sample_path.name)
