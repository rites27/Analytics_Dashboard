"""Column detection, alias matching, mapping validation, and date format inspection."""

from __future__ import annotations

import re
from typing import Iterable

import pandas as pd

CANONICAL_FIELDS: tuple[str, ...] = (
    "date",
    "revenue",
    "quantity",
    "unit_price",
    "product",
    "category",
    "customer_id",
    "order_id",
    "order_status",
    "payment_method",
)

FIELD_ALIASES: dict[str, tuple[str, ...]] = {
    "date": (
        "date",
        "order_date",
        "created_at",
        "invoice_date",
        "transaction_date",
        "purchase_date",
        "sale_date",
        "billing_date",
    ),
    "revenue": (
        "revenue",
        "total",
        "total_amount",
        "amount",
        "sales",
        "net_sales",
        "line_total",
        "total_price",
        "subtotal",
    ),
    "quantity": (
        "quantity",
        "qty",
        "units",
        "unit_count",
        "item_quantity",
        "items",
    ),
    "unit_price": (
        "unit_price",
        "price",
        "rate",
        "item_price",
        "selling_price",
    ),
    "product": (
        "product",
        "product_name",
        "item",
        "item_name",
        "sku",
        "service",
        "service_name",
    ),
    "category": (
        "category",
        "product_category",
        "department",
        "segment",
        "product_type",
        "group",
    ),
    "customer_id": (
        "customer_id",
        "customer",
        "client_id",
        "client",
        "client_email",
        "customer_email",
        "email",
        "buyer",
        "account",
        "account_id",
    ),
    "order_id": (
        "order_id",
        "invoice_id",
        "transaction_id",
        "order_no",
        "order_number",
        "invoice_no",
        "id",
    ),
    "order_status": (
        "order_status",
        "status",
        "state",
        "fulfillment_status",
    ),
    "payment_method": (
        "payment_method",
        "payment",
        "payment_type",
        "method",
        "payment_mode",
    ),
}

FIELD_SPECS: list[dict[str, object]] = [
    {"field": "date", "label": "Date", "required": True, "group": "required"},
    {
        "field": "revenue",
        "label": "Revenue / Total",
        "required": False,
        "group": "revenue_or_calc",
        "note": "Required unless both Quantity and Unit Price are mapped.",
    },
    {
        "field": "quantity",
        "label": "Quantity",
        "required": False,
        "group": "revenue_or_calc",
    },
    {
        "field": "unit_price",
        "label": "Unit Price",
        "required": False,
        "group": "revenue_or_calc",
    },
    {"field": "product", "label": "Product / Item", "required": False, "group": "optional"},
    {"field": "category", "label": "Category", "required": False, "group": "optional"},
    {"field": "customer_id", "label": "Customer ID / Email", "required": False, "group": "optional"},
    {"field": "order_id", "label": "Order ID", "required": False, "group": "optional"},
    {"field": "order_status", "label": "Order Status", "required": False, "group": "optional"},
    {"field": "payment_method", "label": "Payment Method", "required": False, "group": "optional"},
]

_NUMERIC_SLASH_OR_DASH_RE = re.compile(
    r"^\s*(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+.*)?$"
)
_ISO_DATE_RE = re.compile(r"^\s*\d{4}[/-]\d{1,2}[/-]\d{1,2}(?:[T\s].*)?$")


def normalize_header(name: str) -> str:
    """Split CamelCase/acronyms and normalize a column header for alias matching."""
    text = str(name).strip()
    text = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1_\2", text)
    text = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", text)
    cleaned = re.sub(r"[^a-z0-9]+", "_", text.lower())
    return cleaned.strip("_")


def suggest_column_mapping(source_columns: Iterable[str]) -> dict[str, str | None]:
    """Auto-detect canonical field mappings without assigning one source column twice."""
    cols = [str(c).strip() for c in source_columns]
    norm_to_originals: dict[str, list[str]] = {}
    for col in cols:
        norm_to_originals.setdefault(normalize_header(col), []).append(col)

    used_sources: set[str] = set()
    mapping: dict[str, str | None] = {field: None for field in CANONICAL_FIELDS}

    # Pass 1: exact canonical matches
    for field in CANONICAL_FIELDS:
        if field in cols and field not in used_sources:
            mapping[field] = field
            used_sources.add(field)

    # Pass 2: normalized alias matches
    for field in CANONICAL_FIELDS:
        if mapping[field] is not None:
            continue
        for alias in FIELD_ALIASES[field]:
            candidates = norm_to_originals.get(alias, [])
            chosen = next((c for c in candidates if c not in used_sources), None)
            if chosen is not None:
                mapping[field] = chosen
                used_sources.add(chosen)
                break

    return mapping


def validate_column_mapping(
    mapping: dict[str, str | None],
    source_columns: Iterable[str],
) -> dict[str, str]:
    """Validate user-supplied or auto-detected column mapping and return clean dict."""
    available = {str(c).strip() for c in source_columns}
    cleaned: dict[str, str] = {}
    used_sources: dict[str, str] = {}

    for canonical, source in mapping.items():
        if canonical not in CANONICAL_FIELDS:
            raise ValueError(f"Unknown target field '{canonical}' in column_mapping.")
        if source is None or str(source).strip() == "":
            continue
        src_name = str(source).strip()
        if src_name not in available:
            raise ValueError(
                f"Mapped source column '{src_name}' for '{canonical}' does not exist in file."
            )
        if src_name in used_sources:
            raise ValueError(
                f"Source column '{src_name}' cannot be mapped to both "
                f"'{used_sources[src_name]}' and '{canonical}'."
            )
        used_sources[src_name] = canonical
        cleaned[canonical] = src_name

    if "date" not in cleaned:
        raise ValueError("A 'date' column must be mapped.")

    has_revenue = "revenue" in cleaned
    has_qty_and_price = "quantity" in cleaned and "unit_price" in cleaned
    if not has_revenue and not has_qty_and_price:
        raise ValueError(
            "Map 'revenue', or map both 'quantity' and 'unit_price' so revenue can be calculated."
        )

    return cleaned


def _parse_single_date(value: object, date_format: str | None) -> pd.Timestamp | pd.NaT:
    """Parse a single date value using explicit DD/MM/YYYY or MM/DD/YYYY preference when given."""
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return pd.NaT
    if isinstance(value, pd.Timestamp):
        return value
    text = str(value).strip()
    if not text:
        return pd.NaT

    if _ISO_DATE_RE.match(text):
        return pd.to_datetime(text, errors="coerce", yearfirst=True)

    if _NUMERIC_SLASH_OR_DASH_RE.match(text):
        if date_format == "DD/MM/YYYY":
            return pd.to_datetime(text, errors="coerce", dayfirst=True)
        if date_format == "MM/DD/YYYY":
            return pd.to_datetime(text, errors="coerce", dayfirst=False)

    return pd.to_datetime(text, errors="coerce")


def inspect_date_series(
    series: pd.Series,
    column_name: str | None,
    date_format: str | None = None,
    preview_limit: int = 5,
) -> dict[str, object]:
    """Detect whether numeric slash/dash dates are ambiguous and return parsed preview."""
    if not column_name:
        return {
            "date_column": None,
            "is_ambiguous": False,
            "detected_format": "NONE",
            "parsed_preview": [],
        }

    non_empty = [
        val for val in series.tolist()
        if val is not None and not (isinstance(val, float) and pd.isna(val)) and str(val).strip() != ""
    ]

    saw_first_gt_12 = False
    saw_second_gt_12 = False
    saw_numeric_slash_dash = False
    saw_iso = False

    for val in non_empty:
        if isinstance(val, pd.Timestamp):
            saw_iso = True
            continue
        text = str(val).strip()
        if _ISO_DATE_RE.match(text):
            saw_iso = True
            continue
        match = _NUMERIC_SLASH_OR_DASH_RE.match(text)
        if match:
            saw_numeric_slash_dash = True
            p1 = int(match.group(1))
            p2 = int(match.group(2))
            if p1 > 12 and p2 <= 12:
                saw_first_gt_12 = True
            elif p2 > 12 and p1 <= 12:
                saw_second_gt_12 = True

    is_ambiguous = False
    detected_format = "ISO"
    if saw_numeric_slash_dash:
        if saw_first_gt_12 and not saw_second_gt_12:
            detected_format = "DD/MM/YYYY"
        elif saw_second_gt_12 and not saw_first_gt_12:
            detected_format = "MM/DD/YYYY"
        else:
            detected_format = "AMBIGUOUS"
            is_ambiguous = True
    elif saw_iso:
        detected_format = "ISO"

    effective_format = date_format if date_format in {"DD/MM/YYYY", "MM/DD/YYYY"} else (
        detected_format if detected_format in {"DD/MM/YYYY", "MM/DD/YYYY"} else None
    )

    parsed_preview: list[dict[str, str | None]] = []
    for val in non_empty[:preview_limit]:
        raw_str = val.isoformat()[:10] if isinstance(val, pd.Timestamp) else str(val).strip()
        if is_ambiguous and effective_format is None:
            parsed_dd = _parse_single_date(val, "DD/MM/YYYY")
            parsed_mm = _parse_single_date(val, "MM/DD/YYYY")
            parsed_preview.append(
                {
                    "raw": raw_str,
                    "parsed": None,
                    "dd_mm_yyyy": parsed_dd.date().isoformat() if not pd.isna(parsed_dd) else None,
                    "mm_dd_yyyy": parsed_mm.date().isoformat() if not pd.isna(parsed_mm) else None,
                }
            )
        else:
            parsed_ts = _parse_single_date(val, effective_format)
            parsed_preview.append(
                {
                    "raw": raw_str,
                    "parsed": parsed_ts.date().isoformat() if not pd.isna(parsed_ts) else None,
                }
            )

    return {
        "date_column": column_name,
        "is_ambiguous": is_ambiguous,
        "detected_format": detected_format,
        "selected_format": effective_format,
        "parsed_preview": parsed_preview,
    }
