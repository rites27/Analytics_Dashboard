"""Business insights endpoint."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, HTTPException, Query, status

from app.services.dataset_store import dataset_store
from app.services.insights_service import generate_business_insights

router = APIRouter(tags=["insights"])


@router.get("/insights")
async def get_insights(
    dataset_id: str = Query(..., min_length=1, description="Temporary dataset ID"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    category: str | None = Query(default=None),
) -> dict[str, object]:
    """Return rule-based, data-driven business insights for a dataset."""
    stored = dataset_store.get(dataset_id)
    if stored is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "message": f"Dataset '{dataset_id}' was not found or has expired."
            },
        )

    currency_symbol = str(stored.data.currency_info.get("symbol") or "")
    try:
        result = generate_business_insights(
            stored.data.revenue_records,
            start_date=start_date,
            end_date=end_date,
            category=category,
            currency_symbol=currency_symbol,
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
        },
        **result,
    }
