"""Paginated dataset records endpoint for chart drill-down."""

from __future__ import annotations

from datetime import date
import math

from fastapi import APIRouter, HTTPException, Query, status

from app.services.dataset_store import dataset_store

router = APIRouter(tags=["records"])


@router.get("/records")
async def get_records(
    dataset_id: str = Query(..., min_length=1, description="Temporary dataset ID"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    category: str | None = Query(default=None),
    product: str | None = Query(default=None),
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    customer_id: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> dict[str, object]:
    """Return paginated valid records matching active filters and drill-down criteria."""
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

    df = stored.data.revenue_records

    if start_date:
        df = df.loc[df["date"].dt.date >= start_date]
    if end_date:
        df = df.loc[df["date"].dt.date <= end_date]

    if category and category.strip().lower() != "all" and "category" in df.columns:
        df = df.loc[df["category"].astype(str).str.strip() == category.strip()]
    if product and "product" in df.columns:
        df = df.loc[df["product"].astype(str).str.strip() == product.strip()]
    if month:
        df = df.loc[df["date"].dt.strftime("%Y-%m") == month]
    if customer_id and "customer_id" in df.columns:
        df = df.loc[df["customer_id"].astype(str).str.strip() == customer_id.strip()]

    total_matching = int(len(df))
    total_pages = max(1, math.ceil(total_matching / page_size)) if total_matching > 0 else 0

    if total_matching == 0:
        return {
            "dataset_id": dataset_id,
            "page": page,
            "page_size": page_size,
            "total_matching": 0,
            "total_pages": 0,
            "records": [],
        }

    sorted_df = df.sort_values("date", ascending=False)
    offset = (page - 1) * page_size
    page_df = sorted_df.iloc[offset : offset + page_size]

    has_product = "product" in page_df.columns
    has_category = "category" in page_df.columns
    has_customer = "customer_id" in page_df.columns
    has_quantity = "quantity" in page_df.columns
    has_order_id = stored.data.capabilities.get("has_order_id", True)

    records: list[dict[str, object]] = []
    for _, row in page_df.iterrows():
        entry: dict[str, object] = {
            "date": row["date"].date().isoformat(),
            "revenue": round(float(row["revenue"]), 2),
        }
        if has_order_id:
            entry["order_id"] = str(row["order_id"])
        if has_customer:
            entry["customer_id"] = str(row["customer_id"])
        if has_product:
            entry["product"] = str(row["product"])
        if has_category:
            entry["category"] = str(row["category"])
        if has_quantity:
            entry["quantity"] = int(row["quantity"])
        records.append(entry)

    return {
        "dataset_id": dataset_id,
        "page": page,
        "page_size": page_size,
        "total_matching": total_matching,
        "total_pages": total_pages,
        "records": records,
    }
