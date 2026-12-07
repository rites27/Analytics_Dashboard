"""Rule-based data-driven business insights service (no external AI APIs)."""

from __future__ import annotations

from datetime import date

import pandas as pd

from app.services.data_processor import exclude_cancelled_orders


def _fmt_amount(amount: float, currency_symbol: str) -> str:
    prefix = currency_symbol or ""
    return f"{prefix}{amount:,.2f}"


def generate_business_insights(
    df: pd.DataFrame,
    start_date: date | None = None,
    end_date: date | None = None,
    category: str | None = None,
    currency_symbol: str = "",
) -> dict[str, object]:
    """Generate structured, data-driven insights from actual dataset metrics."""
    if start_date and end_date and start_date > end_date:
        raise ValueError("start_date cannot be after end_date.")

    filtered = exclude_cancelled_orders(df)
    has_category = "category" in filtered.columns
    has_product = "product" in filtered.columns
    has_customer = "customer_id" in filtered.columns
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
            "insights": [
                {
                    "id": "no_data",
                    "title": "No Matching Transactions",
                    "description": (
                        "No valid (non-cancelled) transactions match the selected filters."
                    ),
                    "type": "info",
                }
            ]
        }

    insights: list[dict[str, object]] = []
    total_revenue = float(filtered["revenue"].sum())

    # 1. Best-selling product (only if product is mapped)
    if has_product:
        if has_quantity:
            total_quantity = int(filtered["quantity"].sum())
            prod_agg = (
                filtered.groupby("product", as_index=False)
                .agg(
                    quantity=("quantity", "sum"),
                    revenue=("revenue", "sum"),
                    orders=("order_id", "count"),
                )
                .sort_values(["quantity", "revenue"], ascending=[False, False])
            )
            best_prod = prod_agg.iloc[0]
            best_qty = int(best_prod["quantity"])
            best_rev = round(float(best_prod["revenue"]), 2)
            qty_share = round((best_qty / total_quantity) * 100, 1) if total_quantity > 0 else 0.0
            insights.append(
                {
                    "id": "best_selling_product",
                    "title": "Best-Selling Product",
                    "description": (
                        f"{best_prod['product']} leads volume with {best_qty:,} units sold "
                        f"({qty_share}% of total units) generating {_fmt_amount(best_rev, currency_symbol)} in revenue."
                    ),
                    "type": "positive",
                    "metric": {
                        "product": best_prod["product"],
                        "quantity": best_qty,
                        "revenue": best_rev,
                    },
                }
            )
        else:
            prod_agg = (
                filtered.groupby("product", as_index=False)
                .agg(revenue=("revenue", "sum"), orders=("order_id", "count"))
                .sort_values(["revenue", "orders"], ascending=[False, False])
            )
            best_prod = prod_agg.iloc[0]
            best_rev = round(float(best_prod["revenue"]), 2)
            insights.append(
                {
                    "id": "best_selling_product",
                    "title": "Top Product by Revenue",
                    "description": (
                        f"{best_prod['product']} leads revenue with {_fmt_amount(best_rev, currency_symbol)} "
                        f"across {int(best_prod['orders']):,} records."
                    ),
                    "type": "positive",
                    "metric": {
                        "product": best_prod["product"],
                        "revenue": best_rev,
                    },
                }
            )

    # Monthly revenue aggregation
    monthly_df = (
        filtered.assign(month=filtered["date"].dt.strftime("%Y-%m"))
        .groupby("month", as_index=False)
        .agg(revenue=("revenue", "sum"), orders=("order_id", "count"))
        .sort_values("month")
    )

    # 2. Highest revenue month
    highest_month = monthly_df.sort_values("revenue", ascending=False).iloc[0]
    insights.append(
        {
            "id": "highest_revenue_month",
            "title": "Highest Revenue Month",
            "description": (
                f"{highest_month['month']} recorded the highest revenue at "
                f"{_fmt_amount(float(highest_month['revenue']), currency_symbol)} across "
                f"{int(highest_month['orders']):,} valid records."
            ),
            "type": "positive",
            "metric": {
                "month": highest_month["month"],
                "revenue": round(float(highest_month["revenue"]), 2),
                "orders": int(highest_month["orders"]),
            },
        }
    )

    # 3. Lowest revenue month
    if len(monthly_df) >= 2:
        lowest_month = monthly_df.sort_values("revenue", ascending=True).iloc[0]
        insights.append(
            {
                "id": "lowest_revenue_month",
                "title": "Lowest Revenue Month",
                "description": (
                    f"{lowest_month['month']} recorded the lowest revenue at "
                    f"{_fmt_amount(float(lowest_month['revenue']), currency_symbol)} across "
                    f"{int(lowest_month['orders']):,} valid records."
                ),
                "type": "info",
                "metric": {
                    "month": lowest_month["month"],
                    "revenue": round(float(lowest_month["revenue"]), 2),
                    "orders": int(lowest_month["orders"]),
                },
            }
        )
    else:
        only_month = monthly_df.iloc[0]
        insights.append(
            {
                "id": "lowest_revenue_month",
                "title": "Single Month Available",
                "description": (
                    f"Only {only_month['month']} is present in the filtered dataset "
                    f"({_fmt_amount(float(only_month['revenue']), currency_symbol)})."
                ),
                "type": "info",
            }
        )

    # 4. Revenue growth or decline (latest month vs previous month)
    if len(monthly_df) >= 2:
        prev_row = monthly_df.iloc[-2]
        curr_row = monthly_df.iloc[-1]
        prev_rev = float(prev_row["revenue"])
        curr_rev = float(curr_row["revenue"])

        if prev_rev > 0:
            pct_change = round(((curr_rev - prev_rev) / prev_rev) * 100, 2)
            if pct_change > 0:
                trend_type = "positive"
                trend_title = "Month-over-Month Revenue Growth"
                trend_desc = (
                    f"Revenue grew {pct_change:.1f}% from {prev_row['month']} "
                    f"({_fmt_amount(prev_rev, currency_symbol)}) to {curr_row['month']} ({_fmt_amount(curr_rev, currency_symbol)})."
                )
            elif pct_change < 0:
                trend_type = "warning"
                trend_title = "Month-over-Month Revenue Decline"
                trend_desc = (
                    f"Revenue declined {abs(pct_change):.1f}% from {prev_row['month']} "
                    f"({_fmt_amount(prev_rev, currency_symbol)}) to {curr_row['month']} ({_fmt_amount(curr_rev, currency_symbol)})."
                )
            else:
                trend_type = "info"
                trend_title = "Stable Monthly Revenue"
                trend_desc = (
                    f"Revenue remained unchanged at {_fmt_amount(curr_rev, currency_symbol)} between "
                    f"{prev_row['month']} and {curr_row['month']}."
                )
            insights.append(
                {
                    "id": "revenue_trend",
                    "title": trend_title,
                    "description": trend_desc,
                    "type": trend_type,
                    "metric": {
                        "previous_month": prev_row["month"],
                        "current_month": curr_row["month"],
                        "change_pct": pct_change,
                    },
                }
            )
    else:
        insights.append(
            {
                "id": "revenue_trend",
                "title": "Insufficient Months for Growth Comparison",
                "description": (
                    "At least 2 months of valid orders are required to calculate "
                    "month-over-month revenue growth or decline."
                ),
                "type": "info",
            }
        )

    # 5. Top customer (only if customer_id is mapped)
    if has_customer:
        cust_agg = (
            filtered.groupby("customer_id", as_index=False)
            .agg(revenue=("revenue", "sum"), orders=("order_id", "count"))
            .sort_values(["revenue", "orders"], ascending=[False, False])
        )
        top_cust = cust_agg.iloc[0]
        top_cust_rev = round(float(top_cust["revenue"]), 2)
        cust_share = round((top_cust_rev / total_revenue) * 100, 1) if total_revenue > 0 else 0.0
        insights.append(
            {
                "id": "top_customer",
                "title": "Top Customer by Revenue",
                "description": (
                    f"Customer {top_cust['customer_id']} is the highest-spending account "
                    f"with {_fmt_amount(top_cust_rev, currency_symbol)} across {int(top_cust['orders']):,} valid "
                    f"orders ({cust_share}% of revenue)."
                ),
                "type": "positive",
                "metric": {
                    "customer_id": top_cust["customer_id"],
                    "revenue": top_cust_rev,
                    "orders": int(top_cust["orders"]),
                },
            }
        )

    # 6. Products with declining sales trends (only if product is mapped)
    if has_product:
        months = monthly_df["month"].tolist()
        if len(months) >= 2:
            split_idx = len(months) // 2
            earlier_months = set(months[:split_idx])
            recent_months = set(months[split_idx:])

            prod_monthly = (
                filtered.assign(month=filtered["date"].dt.strftime("%Y-%m"))
                .groupby(["product", "month"], as_index=False)
                .agg(revenue=("revenue", "sum"))
            )

            declining: list[dict[str, object]] = []
            for product_name, group in prod_monthly.groupby("product"):
                earlier_vals = group.loc[group["month"].isin(earlier_months), "revenue"]
                recent_vals = group.loc[group["month"].isin(recent_months), "revenue"]
                earlier_avg = float(earlier_vals.sum()) / len(earlier_months)
                recent_avg = float(recent_vals.sum()) / len(recent_months)

                if earlier_avg > 0 and recent_avg < earlier_avg:
                    drop_pct = round(((earlier_avg - recent_avg) / earlier_avg) * 100, 1)
                    if drop_pct >= 10.0:
                        declining.append(
                            {
                                "product": product_name,
                                "drop_pct": drop_pct,
                                "earlier_monthly_avg": round(earlier_avg, 2),
                                "recent_monthly_avg": round(recent_avg, 2),
                            }
                        )

            declining.sort(key=lambda item: item["drop_pct"], reverse=True)

            if declining:
                summary_list = ", ".join(
                    f"{item['product']} (-{item['drop_pct']}%)"
                    for item in declining[:3]
                )
                insights.append(
                    {
                        "id": "declining_products",
                        "title": "Products with Declining Sales Trends",
                        "description": (
                            f"{len(declining)} product(s) saw >=10% lower average monthly "
                            f"revenue in the recent period compared to earlier months: "
                            f"{summary_list}."
                        ),
                        "type": "warning",
                        "metric": {"products": declining},
                    }
                )
            else:
                insights.append(
                    {
                        "id": "declining_products",
                        "title": "No Major Product Sales Declines",
                        "description": (
                            "No products experienced a >=10% drop in average monthly "
                            "revenue between the earlier and recent periods."
                        ),
                        "type": "info",
                        "metric": {"products": []},
                    }
                )
        else:
            insights.append(
                {
                    "id": "declining_products",
                    "title": "Product Trend Detection Unavailable",
                    "description": (
                        "At least 2 months of data are required to evaluate declining "
                        "product sales trends."
                    ),
                    "type": "info",
                    "metric": {"products": []},
                }
            )

    return {"insights": insights}
