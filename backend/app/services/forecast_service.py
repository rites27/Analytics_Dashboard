"""Lightweight 30-day sales forecasting service."""

from __future__ import annotations

from datetime import timedelta

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

from app.services.data_processor import exclude_cancelled_orders

MIN_HISTORICAL_DAYS = 7
FORECAST_DISCLAIMER = (
    "All forecast values are statistical estimates derived from historical daily "
    "revenue and do not guarantee future sales performance."
)


def generate_sales_forecast(
    df: pd.DataFrame,
    category: str | None = None,
    horizon_days: int = 30,
) -> dict[str, object]:
    """Aggregate historical daily revenue and produce a baseline 30-day estimate."""
    filtered = exclude_cancelled_orders(df)

    normalized_category = (category or "").strip()
    if normalized_category and normalized_category.lower() != "all":
        filtered = filtered.loc[
            filtered["category"].astype(str).str.strip() == normalized_category
        ]

    if filtered.empty:
        return {
            "status": "insufficient_data",
            "message": "No valid (non-cancelled) historical records available for forecasting.",
            "methodology": "Baseline linear trend (scikit-learn LinearRegression).",
            "disclaimer": FORECAST_DISCLAIMER,
            "historical": [],
            "forecast": [],
        }

    daily_df = (
        filtered.assign(order_date=filtered["date"].dt.date)
        .groupby("order_date", as_index=False)
        .agg(revenue=("revenue", "sum"))
        .sort_values("order_date")
    )

    historical = [
        {
            "date": row["order_date"].isoformat(),
            "revenue": round(float(row["revenue"]), 2),
            "is_estimate": False,
        }
        for _, row in daily_df.iterrows()
    ]

    if len(daily_df) < MIN_HISTORICAL_DAYS:
        return {
            "status": "insufficient_data",
            "message": (
                f"At least {MIN_HISTORICAL_DAYS} distinct days of historical sales data "
                f"are required to generate a {horizon_days}-day estimate "
                f"(found {len(daily_df)})."
            ),
            "methodology": "Baseline linear trend (scikit-learn LinearRegression).",
            "disclaimer": FORECAST_DISCLAIMER,
            "historical": historical,
            "forecast": [],
        }

    first_date = daily_df["order_date"].iloc[0]
    last_date = daily_df["order_date"].iloc[-1]

    day_offsets = np.array(
        [(d - first_date).days for d in daily_df["order_date"]], dtype=float
    ).reshape(-1, 1)
    y = daily_df["revenue"].to_numpy(dtype=float)

    model = LinearRegression()
    model.fit(day_offsets, y)

    last_offset = (last_date - first_date).days
    future_offsets = np.array(
        [last_offset + i for i in range(1, horizon_days + 1)], dtype=float
    ).reshape(-1, 1)
    raw_preds = model.predict(future_offsets)

    forecast = []
    for step, raw_val in enumerate(raw_preds, start=1):
        pred_date = last_date + timedelta(days=step)
        estimated_revenue = round(max(0.0, float(raw_val)), 2)
        forecast.append(
            {
                "date": pred_date.isoformat(),
                "predicted_revenue": estimated_revenue,
                "is_estimate": True,
                "label": "Estimated",
            }
        )

    return {
        "status": "ok",
        "message": (
            f"Generated {horizon_days}-day estimated sales forecast from "
            f"{len(daily_df)} historical sales days."
        ),
        "methodology": (
            "Baseline linear trend (scikit-learn LinearRegression) over historical "
            "daily revenue, floored at 0.00."
        ),
        "disclaimer": FORECAST_DISCLAIMER,
        "historical": historical,
        "forecast": forecast,
    }
