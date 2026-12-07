"""Dashboard analytics calculation service."""

from __future__ import annotations

from datetime import date, timedelta

import pandas as pd

from app.services.data_processor import exclude_cancelled_orders

VALID_COMPARISON_MODES = {"equivalent", "month", "quarter", "year"}


def _filter_by_date_range(
    df: pd.DataFrame, start: date, end: date
) -> pd.DataFrame:
    """Filter DataFrame rows inclusive of start and end dates."""
    if df.empty:
        return df
    dates = df["date"].dt.date
    return df.loc[(dates >= start) & (dates <= end)]


def _compute_previous_window(
    current_start: date, current_end: date, comparison_mode: str
) -> tuple[date, date]:
    """Compute the previous comparison window for equivalent, month, quarter, or year."""
    if comparison_mode == "month":
        prev_start = (pd.Timestamp(current_start) - pd.DateOffset(months=1)).date()
        prev_end = (pd.Timestamp(current_end) - pd.DateOffset(months=1)).date()
        return prev_start, prev_end
    if comparison_mode == "quarter":
        prev_start = (pd.Timestamp(current_start) - pd.DateOffset(months=3)).date()
        prev_end = (pd.Timestamp(current_end) - pd.DateOffset(months=3)).date()
        return prev_start, prev_end
    if comparison_mode == "year":
        prev_start = (pd.Timestamp(current_start) - pd.DateOffset(years=1)).date()
        prev_end = (pd.Timestamp(current_end) - pd.DateOffset(years=1)).date()
        return prev_start, prev_end

    period_days = (current_end - current_start).days + 1
    prev_end = current_start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=period_days - 1)
    return prev_start, prev_end


def compute_dashboard_metrics(
    df: pd.DataFrame,
    start_date: date | None = None,
    end_date: date | None = None,
    category: str | None = None,
    comparison_mode: str = "equivalent",
) -> dict[str, object]:
    """Compute dashboard KPIs, period-over-period comparison, and chart series."""
    if comparison_mode not in VALID_COMPARISON_MODES:
        raise ValueError(
            f"Invalid comparison_mode '{comparison_mode}'. "
            f"Choose from: {', '.join(sorted(VALID_COMPARISON_MODES))}."
        )

    active_df = exclude_cancelled_orders(df)
    has_category = "category" in active_df.columns
    has_customer = "customer_id" in active_df.columns

    normalized_category = (category or "").strip()
    if has_category and normalized_category and normalized_category.lower() != "all":
        active_df = active_df.loc[
            active_df["category"].astype(str).str.strip() == normalized_category
        ].copy()

    if active_df.empty:
        period_start = start_date.isoformat() if start_date else None
        period_end = end_date.isoformat() if end_date else None
        return {
            "kpis": {
                "total_revenue": 0.0,
                "total_orders": 0,
                "unique_customers": 0 if has_customer else None,
                "average_order_value": 0.0,
                "previous_revenue": 0.0,
                "revenue_diff": 0.0,
                "revenue_growth_pct": 0.0,
                "previous_orders": 0,
                "orders_diff": 0,
                "orders_growth_pct": 0.0,
                "has_previous_data": False,
                "comparison_mode": comparison_mode,
            },
            "periods": {
                "current": {"start": period_start, "end": period_end},
                "previous": {"start": None, "end": None},
            },
            "charts": {
                "revenue_by_date": [],
                "revenue_by_category": [],
            },
        }

    min_data_date = active_df["date"].min().date()
    max_data_date = active_df["date"].max().date()

    current_start = start_date or min_data_date
    current_end = end_date or max_data_date

    if current_start > current_end:
        raise ValueError("start_date cannot be after end_date.")

    prev_start, prev_end = _compute_previous_window(
        current_start, current_end, comparison_mode
    )

    current_df = _filter_by_date_range(active_df, current_start, current_end)
    prev_df = _filter_by_date_range(active_df, prev_start, prev_end)

    total_revenue = round(float(current_df["revenue"].sum()), 2)
    total_orders = int(len(current_df))
    unique_customers = (
        (int(current_df["customer_id"].nunique()) if total_orders > 0 else 0)
        if has_customer
        else None
    )
    average_order_value = (
        round(total_revenue / total_orders, 2) if total_orders > 0 else 0.0
    )

    previous_orders = int(len(prev_df))
    previous_revenue = round(float(prev_df["revenue"].sum()), 2)
    has_previous_data = previous_orders > 0

    revenue_diff = round(total_revenue - previous_revenue, 2)
    orders_diff = total_orders - previous_orders

    if not has_previous_data:
        revenue_growth_pct: float | None = 0.0 if total_revenue == 0 else None
        orders_growth_pct: float | None = 0.0 if total_orders == 0 else None
    else:
        revenue_growth_pct = (
            round((revenue_diff / previous_revenue) * 100, 2)
            if previous_revenue > 0
            else (0.0 if total_revenue == 0 else None)
        )
        orders_growth_pct = round((orders_diff / previous_orders) * 100, 2)

    if current_df.empty:
        revenue_by_date = []
        revenue_by_category = []
    else:
        by_date = (
            current_df.assign(date_str=current_df["date"].dt.strftime("%Y-%m-%d"))
            .groupby("date_str", as_index=False)
            .agg(revenue=("revenue", "sum"), orders=("order_id", "count"))
            .sort_values("date_str")
        )
        revenue_by_date = [
            {
                "date": row["date_str"],
                "revenue": round(float(row["revenue"]), 2),
                "orders": int(row["orders"]),
            }
            for _, row in by_date.iterrows()
        ]

        if has_category:
            by_cat = (
                current_df.groupby("category", as_index=False)
                .agg(revenue=("revenue", "sum"), orders=("order_id", "count"))
                .sort_values("revenue", ascending=False)
            )
            revenue_by_category = [
                {
                    "category": row["category"],
                    "revenue": round(float(row["revenue"]), 2),
                    "orders": int(row["orders"]),
                }
                for _, row in by_cat.iterrows()
            ]
        else:
            revenue_by_category = []

    return {
        "kpis": {
            "total_revenue": total_revenue,
            "total_orders": total_orders,
            "unique_customers": unique_customers,
            "average_order_value": average_order_value,
            "previous_revenue": previous_revenue,
            "revenue_diff": revenue_diff,
            "revenue_growth_pct": revenue_growth_pct,
            "previous_orders": previous_orders,
            "orders_diff": orders_diff,
            "orders_growth_pct": orders_growth_pct,
            "has_previous_data": has_previous_data,
            "comparison_mode": comparison_mode,
        },
        "periods": {
            "current": {
                "start": current_start.isoformat(),
                "end": current_end.isoformat(),
            },
            "previous": {
                "start": prev_start.isoformat(),
                "end": prev_end.isoformat(),
            },
        },
        "charts": {
            "revenue_by_date": revenue_by_date,
            "revenue_by_category": revenue_by_category,
        },
    }
