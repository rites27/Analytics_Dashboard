"""Customer analysis calculation service returning chart-ready JSON."""

from __future__ import annotations

from datetime import date

import pandas as pd

from app.services.data_processor import exclude_cancelled_orders


def compute_customer_analysis(
    df: pd.DataFrame,
    start_date: date | None = None,
    end_date: date | None = None,
    category: str | None = None,
    top_n: int = 10,
) -> dict[str, object]:
    """Compute new vs returning customers, purchase frequency, and customer totals."""
    if start_date and end_date and start_date > end_date:
        raise ValueError("start_date cannot be after end_date.")

    if "customer_id" not in df.columns:
        return {
            "available": False,
            "message": (
                "Customer Analytics is unavailable because no Customer ID column "
                "was mapped in this dataset."
            ),
            "summary": None,
            "customer_segments": [],
            "monthly_new_vs_returning": [],
            "purchase_frequency_distribution": [],
            "top_customers": [],
            "customer_totals": [],
        }

    valid_history = exclude_cancelled_orders(df)
    has_category = "category" in valid_history.columns
    has_quantity = "quantity" in valid_history.columns

    if valid_history.empty:
        return {
            "available": True,
            "summary": {
                "total_customers": 0,
                "new_customers": 0,
                "returning_customers": 0,
                "average_purchase_frequency": 0.0,
                "customer_type_definition": (
                    "No valid (non-cancelled) transactions in dataset."
                ),
            },
            "customer_segments": [],
            "monthly_new_vs_returning": [],
            "purchase_frequency_distribution": [],
            "top_customers": [],
            "customer_totals": [],
        }

    first_purchase_map = (
        valid_history.groupby("customer_id")["date"].min().dt.date.to_dict()
    )

    filtered = valid_history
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
            "available": True,
            "summary": {
                "total_customers": 0,
                "new_customers": 0,
                "returning_customers": 0,
                "average_purchase_frequency": 0.0,
                "customer_type_definition": (
                    "New: first valid purchase in selected period; "
                    "Returning: prior valid purchase before start_date (or 2+ valid orders when unfiltered)."
                ),
            },
            "customer_segments": [],
            "monthly_new_vs_returning": [],
            "purchase_frequency_distribution": [],
            "top_customers": [],
            "customer_totals": [],
        }

    agg_spec: dict[str, tuple[str, str]] = {
        "total_revenue": ("revenue", "sum"),
        "order_count": ("order_id", "count"),
        "first_in_period": ("date", "min"),
        "last_in_period": ("date", "max"),
    }
    if has_quantity:
        agg_spec["total_quantity"] = ("quantity", "sum")

    cust_agg = (
        filtered.groupby("customer_id", as_index=False)
        .agg(**agg_spec)
        .sort_values(["total_revenue", "order_count"], ascending=[False, False])
    )

    if start_date:
        definition = (
            f"New: first valid purchase in dataset on or after {start_date.isoformat()}; "
            f"Returning: prior valid purchase before {start_date.isoformat()}."
        )
    else:
        definition = (
            "New: 1 valid (non-cancelled) order in available dataset history; "
            "Returning: 2 or more valid orders in available dataset history."
        )

    customer_totals: list[dict[str, object]] = []
    new_count = 0
    returning_count = 0

    for _, row in cust_agg.iterrows():
        cid = str(row["customer_id"])
        order_count = int(row["order_count"])
        total_rev = round(float(row["total_revenue"]), 2)
        aov = round(total_rev / order_count, 2) if order_count > 0 else 0.0
        first_ever = first_purchase_map[cid]

        if start_date:
            is_returning = first_ever < start_date
        else:
            is_returning = order_count >= 2

        if is_returning:
            returning_count += 1
            cust_type = "Returning"
        else:
            new_count += 1
            cust_type = "New"

        entry: dict[str, object] = {
            "customer_id": cid,
            "customer_type": cust_type,
            "total_revenue": total_rev,
            "order_count": order_count,
            "average_order_value": aov,
            "first_purchase_date": first_ever.isoformat(),
            "last_purchase_date": row["last_in_period"].date().isoformat(),
        }
        if has_quantity:
            entry["total_quantity"] = int(row["total_quantity"])
        customer_totals.append(entry)

    total_customers = len(customer_totals)
    total_orders = int(cust_agg["order_count"].sum())
    avg_freq = round(total_orders / total_customers, 2) if total_customers > 0 else 0.0

    freq_series = cust_agg["order_count"].value_counts().sort_index()
    purchase_frequency_distribution = [
        {"order_count": int(orders), "customers": int(count)}
        for orders, count in freq_series.items()
    ]

    monthly_df = filtered.assign(
        month_str=filtered["date"].dt.strftime("%Y-%m"),
        first_month=filtered["customer_id"].map(
            lambda c: first_purchase_map[c].strftime("%Y-%m")
        ),
    )
    monthly_cust = monthly_df[["month_str", "customer_id", "first_month"]].drop_duplicates()
    monthly_cust["is_new"] = monthly_cust["month_str"] == monthly_cust["first_month"]

    monthly_grouped = (
        monthly_cust.groupby("month_str", as_index=False)
        .agg(
            new_customers=("is_new", "sum"),
            total_active=("customer_id", "count"),
        )
        .sort_values("month_str")
    )
    monthly_new_vs_returning = [
        {
            "month": row["month_str"],
            "new_customers": int(row["new_customers"]),
            "returning_customers": int(row["total_active"] - row["new_customers"]),
        }
        for _, row in monthly_grouped.iterrows()
    ]

    return {
        "available": True,
        "summary": {
            "total_customers": total_customers,
            "new_customers": new_count,
            "returning_customers": returning_count,
            "average_purchase_frequency": avg_freq,
            "customer_type_definition": definition,
        },
        "customer_segments": [
            {"segment": "New Customers", "count": new_count},
            {"segment": "Returning Customers", "count": returning_count},
        ],
        "monthly_new_vs_returning": monthly_new_vs_returning,
        "purchase_frequency_distribution": purchase_frequency_distribution,
        "top_customers": customer_totals[:top_n],
        "customer_totals": customer_totals,
    }
