"""Sales forecast endpoint."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, status

from app.services.dataset_store import dataset_store
from app.services.forecast_service import generate_sales_forecast

router = APIRouter(tags=["forecast"])


@router.get("/forecast")
async def get_forecast(
    dataset_id: str = Query(..., min_length=1, description="Temporary dataset ID"),
    category: str | None = Query(default=None),
    horizon_days: int = Query(default=30, ge=1, le=90),
) -> dict[str, object]:
    """Return historical daily revenue and a baseline 30-day estimated forecast."""
    stored = dataset_store.get(dataset_id)
    if stored is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "message": f"Dataset '{dataset_id}' was not found or has expired."
            },
        )

    result = generate_sales_forecast(
        stored.data.revenue_records,
        category=category,
        horizon_days=horizon_days,
    )

    return {
        "dataset_id": dataset_id,
        "filters": {
            "category": category if category and category.lower() != "all" else None,
            "horizon_days": horizon_days,
        },
        **result,
    }
