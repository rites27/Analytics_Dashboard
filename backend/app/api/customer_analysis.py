"""Customer analysis endpoint."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, HTTPException, Query, status

from app.services.customer_analysis_service import compute_customer_analysis
from app.services.dataset_store import dataset_store

router = APIRouter(tags=["customer-analysis"])


@router.get("/customer-analysis")
async def get_customer_analysis(
    dataset_id: str = Query(..., min_length=1, description="Temporary dataset ID"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    category: str | None = Query(default=None),
    top_n: int = Query(default=10, ge=1, le=100),
) -> dict[str, object]:
    """Return new vs returning customer metrics, purchase frequency, and customer totals."""
    stored = dataset_store.get(dataset_id)
    if stored is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "message": f"Dataset '{dataset_id}' was not found or has expired."
            },
        )

    try:
        analysis = compute_customer_analysis(
            stored.data.revenue_records,
            start_date=start_date,
            end_date=end_date,
            category=category,
            top_n=top_n,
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
            "top_n": top_n,
        },
        **analysis,
    }
