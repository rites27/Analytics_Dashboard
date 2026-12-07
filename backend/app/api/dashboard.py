"""Dashboard analytics endpoint."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, HTTPException, Query, status

from app.services.dashboard_service import compute_dashboard_metrics
from app.services.dataset_store import dataset_store

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
async def get_dashboard(
    dataset_id: str = Query(..., min_length=1, description="Temporary dataset ID"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    category: str | None = Query(default=None),
    comparison_mode: str = Query(
        default="equivalent",
        description="Period comparison mode: equivalent, month, quarter, or year",
    ),
) -> dict[str, object]:
    """Return aggregated KPIs, revenue growth, and chart series for a dataset."""
    stored = dataset_store.get(dataset_id)
    if stored is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "message": f"Dataset '{dataset_id}' was not found or has expired."
            },
        )

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": "start_date cannot be after end_date."},
        )

    try:
        metrics = compute_dashboard_metrics(
            stored.data.revenue_records,
            start_date=start_date,
            end_date=end_date,
            category=category,
            comparison_mode=comparison_mode,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": str(exc)},
        ) from exc

    return {
        "dataset_id": dataset_id,
        "filters": {
            "start_date": start_date.isoformat() if start_date else None,
            "end_date": end_date.isoformat() if end_date else None,
            "category": category if category and category.lower() != "all" else None,
            "comparison_mode": comparison_mode,
        },
        **metrics,
    }
