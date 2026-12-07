"""Sales analysis calculation service returning Recharts-ready series."""

from __future__ import annotations

from datetime import date

import pandas as pd

from app.services.data_processor import exclude_cancelled_orders


def compute_sales_analysis(
    df: pd.DataFrame,
    start_date: date | None = None,
    end_date: date | None = None,
    category: str | None = None,
    top_n: int = 10,
) -> dict[str, list[dict[str, object]]]:
    """Compute daily, monthly, product, category, and best-selling product series."""
    if start_date and end_date and start_date > end_date:
        raise ValueError("start_date cannot be after end_date.")

    filtered = exclude_cancelled_orders(df)
    has_category = "category" in filtered.columns
    has_product = "product" in filtered.columns
    has_quantity = "quantity" in filtered.columns

    normalized_category = (category or "").strip()
    if has_category and normalized_category and normalized_category.lower() != "all":
        filtered = filtered.loc[
            filtered["category"].astype(str).str.strip() == normalized_category
        ]

    if start_date:
        filtered = filtered.loc[filtered["date"].dt.date >= start_date]
    if end_date:
        filtered = filtered.loc[filtered["date"].dt.date <= end_date]

    if filtered.empty:
        return {
            "daily_revenue": [],
            "monthly_revenue": [],
            "product_revenue": [],
            "category_revenue": [],
            "best_selling_products": [],
        }

    agg_spec: dict[str, tuple[str, str]] = {
        "revenue": ("revenue", "sum"),
        "orders": ("order_id", "count"),
    }
    if has_quantity:
        agg_spec["quantity"] = ("quantity", "sum")

    daily_df = (
        filtered.assign(date_str=filtered["date"].dt.strftime("%Y-%m-%d"))
        .groupby("date_str", as_index=False)
        .agg(**agg_spec)
        .sort_values("date_str")
    )
    daily_revenue = [
        {
            "date": row["date_str"],
            "revenue": round(float(row["revenue"]), 2),
            "orders": int(row["orders"]),
            **({"quantity": int(row["quantity"])} if has_quantity else {}),
        }
        for _, row in daily_df.iterrows()
    ]

    monthly_df = (
        filtered.assign(month_str=filtered["date"].dt.strftime("%Y-%m"))
        .groupby("month_str", as_index=False)
        .agg(**agg_spec)
        .sort_values("month_str")
    )
    monthly_revenue = [
        {
            "month": row["month_str"],
            "revenue": round(float(row["revenue"]), 2),
            "orders": int(row["orders"]),
            **({"quantity": int(row["quantity"])} if has_quantity else {}),
        }
        for _, row in monthly_df.iterrows()
    ]

    if has_product:
        group_cols = ["product", "category"] if has_category else ["product"]
        sort_cols = ["revenue", "quantity"] if has_quantity else ["revenue", "orders"]
        product_df = (
            filtered.groupby(group_cols, as_index=False)
            .agg(**agg_spec)
            .sort_values(sort_cols, ascending=[False, False])
        )
        product_revenue = [
            {
                "product": row["product"],
                "category": row["category"] if has_category else None,
                "revenue": round(float(row["revenue"]), 2),
                "orders": int(row["orders"]),
                **({"quantity": int(row["quantity"])} if has_quantity else {}),
            }
            for _, row in product_df.iterrows()
        ]

        best_sort = ["quantity", "revenue"] if has_quantity else ["revenue", "orders"]
        best_df = product_df.sort_values(best_sort, ascending=[False, False]).head(top_n)
        best_selling_products = [
            {
                "product": row["product"],
                "category": row["category"] if has_category else None,
                **({"quantity": int(row["quantity"])} if has_quantity else {}),
                "revenue": round(float(row["revenue"]), 2),
                "orders": int(row["orders"]),
            }
            for _, row in best_df.iterrows()
        ]
    else:
        product_revenue = []
        best_selling_products = []

    if has_category:
        category_df = (
            filtered.groupby("category", as_index=False)
            .agg(**agg_spec)
            .sort_values("revenue", ascending=False)
        )
        category_revenue = [
            {
                "category": row["category"],
                "revenue": round(float(row["revenue"]), 2),
                "orders": int(row["orders"]),
                **({"quantity": int(row["quantity"])} if has_quantity else {}),
            }
            for _, row in category_df.iterrows()
        ]
    else:
        category_revenue = []

    return {
        "daily_revenue": daily_revenue,
        "monthly_revenue": monthly_revenue,
        "product_revenue": product_revenue,
        "category_revenue": category_revenue,
        "best_selling_products": best_selling_products,
    }
