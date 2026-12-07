"""Reusable Pandas data ingestion and validation service for InsightHub.

This module is intentionally decoupled from FastAPI routes so it can be reused
across API endpoints, background jobs, and analytics pipelines.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from io import BytesIO
from pathlib import Path
import re
from typing import BinaryIO

from openpyxl import load_workbook
import pandas as pd

from app.services.column_mapper import (
    FIELD_SPECS,
    _parse_single_date,
    inspect_date_series,
    suggest_column_mapping,
    validate_column_mapping,
)

REQUIRED_COLUMNS: tuple[str, ...] = (
    "order_id",
    "date",
    "customer_id",
    "product",
    "category",
    "quantity",
    "unit_price",
    "revenue",
    "payment_method",
    "order_status",
)

STRING_COLUMNS: tuple[str, ...] = (
    "order_id",
    "customer_id",
    "product",
    "category",
    "payment_method",
    "order_status",
)

NUMERIC_COLUMNS: tuple[str, ...] = ("quantity", "unit_price", "revenue")

CANCELLED_STATUS = "cancelled"
MAX_REPORTED_ERRORS = 25

_CURRENCY_CLEAN_RE = re.compile(r"[\s,$€£₹]|\b(?:USD|INR|EUR|GBP)\b", re.IGNORECASE)


class DataValidationError(ValueError):
    """Raised when uploaded or loaded sales data fails structural or business validation."""

    def __init__(
        self,
        message: str,
        errors: list[str] | None = None,
        invalid_records_count: int | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.errors = errors or [message]
        self.invalid_records_count = invalid_records_count

    def to_dict(self) -> dict[str, object]:
        """Return a structured error payload suitable for API responses."""
        payload: dict[str, object] = {
            "message": self.message,
            "errors": self.errors,
        }
        if self.invalid_records_count is not None:
            payload["invalid_records_count"] = self.invalid_records_count
        return payload


@dataclass(frozen=True)
class ProcessedSalesData:
    """Validated sales dataset along with cancelled-order-excluded revenue view."""

    all_records: pd.DataFrame
    revenue_records: pd.DataFrame
    total_rows: int
    excluded_cancelled_count: int
    total_business_revenue: float
    capabilities: dict[str, bool] = field(
        default_factory=lambda: {
            "has_category": True,
            "has_customer": True,
            "has_product": True,
            "has_quantity": True,
            "has_order_status": True,
            "has_order_id": True,
        }
    )
    selected_sheet: str | None = None
    available_sheets: tuple[str, ...] = ()
    currency_info: dict[str, str | None] = field(
        default_factory=lambda: {
            "symbol": None,
            "code": None,
            "status": "none",
            "label": "Unspecified",
        }
    )
    duplicate_order_ids: int = 0


def _resolve_filename(
    source: str | Path | BinaryIO | bytes, filename: str | None
) -> str:
    resolved_name = filename
    if resolved_name is None and isinstance(source, (str, Path)):
        resolved_name = str(source)
    if not resolved_name:
        raise DataValidationError(
            "Filename with extension (.csv, .xlsx, .xls) is required to determine file format."
        )
    return resolved_name


def _get_excel_sheets(
    source: str | Path | BinaryIO | bytes, filename: str
) -> list[str]:
    """Read sheet names from an Excel workbook safely."""
    file_input: str | Path | BytesIO | BinaryIO
    if isinstance(source, bytes):
        file_input = BytesIO(source)
    else:
        if hasattr(source, "seek"):
            source.seek(0)
        file_input = source

    try:
        wb = load_workbook(file_input, read_only=True, data_only=True)
        sheets = list(wb.sheetnames)
        wb.close()
    except Exception as exc:
        raise DataValidationError(
            f"Failed to read Excel workbook '{Path(filename).name}': {exc}"
        ) from exc

    if not sheets:
        raise DataValidationError(
            f"Excel workbook '{Path(filename).name}' contains no sheets."
        )
    return sheets


def _read_csv_with_fallback(
    file_input: str | Path | BytesIO | BinaryIO, nrows: int | None
) -> pd.DataFrame:
    """Read CSV trying UTF-8 (with BOM) first, then Windows-1252 and Latin-1."""
    last_exc: UnicodeDecodeError | None = None
    for enc in ("utf-8-sig", "cp1252", "latin-1"):
        if hasattr(file_input, "seek"):
            file_input.seek(0)
        try:
            return pd.read_csv(file_input, nrows=nrows, encoding=enc)
        except UnicodeDecodeError as exc:
            last_exc = exc
    if last_exc is not None:
        raise last_exc
    return pd.read_csv(file_input, nrows=nrows)


def _read_xlsx_fast(
    source: str | Path | BinaryIO | bytes,
    filename: str,
    sheet_name: str | None = None,
    nrows: int | None = None,
) -> tuple[pd.DataFrame, list[str], str]:
    """Read an .xlsx sheet in a single read-only pass (fast for previews and large files)."""
    file_input: str | Path | BytesIO | BinaryIO
    if isinstance(source, bytes):
        file_input = BytesIO(source)
    else:
        if hasattr(source, "seek"):
            source.seek(0)
        file_input = source

    try:
        wb = load_workbook(file_input, read_only=True, data_only=True)
    except Exception as exc:
        raise DataValidationError(
            f"Failed to read Excel workbook '{Path(filename).name}': {exc}"
        ) from exc

    try:
        available_sheets = list(wb.sheetnames)
        if not available_sheets:
            raise DataValidationError(
                f"Excel workbook '{Path(filename).name}' contains no sheets."
            )

        selected_sheet = sheet_name or available_sheets[0]
        if selected_sheet not in available_sheets:
            raise DataValidationError(
                f"Sheet '{selected_sheet}' was not found in '{Path(filename).name}'. "
                f"Available sheets: {', '.join(available_sheets)}."
            )

        ws = wb[selected_sheet]
        row_iter = ws.iter_rows(values_only=True)
        header_row = next(row_iter, None)
        if header_row is None:
            raise DataValidationError(
                f"The dataset (sheet '{selected_sheet}') contains no rows."
            )

        columns = [
            str(col).strip() if col is not None else f"Unnamed: {idx}"
            for idx, col in enumerate(header_row)
        ]

        rows: list[tuple[object, ...]] = []
        for idx, row in enumerate(row_iter):
            if nrows is not None and idx >= nrows:
                break
            rows.append(row)
    finally:
        wb.close()

    if not rows:
        raise DataValidationError(
            f"The dataset (sheet '{selected_sheet}') contains no rows."
        )

    df = pd.DataFrame(rows, columns=columns)
    return df, available_sheets, selected_sheet


def _read_dataframe(
    source: str | Path | BinaryIO | bytes,
    filename: str | None = None,
    sheet_name: str | None = None,
    nrows: int | None = None,
) -> tuple[pd.DataFrame, list[str], str | None]:
    """Read a CSV or Excel file into a raw Pandas DataFrame along with sheet metadata."""
    resolved_name = _resolve_filename(source, filename)
    suffix = Path(resolved_name).suffix.lower()
    if suffix not in {".csv", ".xlsx", ".xls"}:
        raise DataValidationError(
            f"Unsupported file format '{suffix}'. Supported formats are: .csv, .xlsx, .xls."
        )

    if suffix == ".xlsx":
        return _read_xlsx_fast(
            source=source,
            filename=resolved_name,
            sheet_name=sheet_name,
            nrows=nrows,
        )

    file_input: str | Path | BytesIO | BinaryIO
    if isinstance(source, bytes):
        file_input = BytesIO(source)
    else:
        if hasattr(source, "seek"):
            source.seek(0)
        file_input = source

    try:
        if suffix == ".csv":
            df = _read_csv_with_fallback(file_input, nrows=nrows)
        else:
            df = pd.read_excel(file_input, sheet_name=0, nrows=nrows)
    except pd.errors.EmptyDataError as exc:
        raise DataValidationError("The provided file is empty.") from exc
    except Exception as exc:
        raise DataValidationError(
            f"Failed to parse '{Path(resolved_name).name}': {exc}"
        ) from exc

    if df.empty:
        raise DataValidationError("The dataset contains no rows.")

    df.columns = [str(col).strip() for col in df.columns]
    return df, [], None


def _serialize_preview_value(value: object) -> object:
    """Convert DataFrame cell values into JSON-safe primitives for preview."""
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return None
    if isinstance(value, pd.Timestamp):
        return value.isoformat()[:10]
    if hasattr(value, "item"):
        return value.item()
    return str(value) if not isinstance(value, (int, float, bool, str)) else value


def inspect_sales_preview(
    source: str | Path | BinaryIO | bytes,
    filename: str,
    sheet_name: str | None = None,
    date_column: str | None = None,
    date_format: str | None = None,
    sample_limit: int = 5,
) -> dict[str, object]:
    """Inspect headers, sample rows, suggested column mapping, and date ambiguity."""
    df, available_sheets, selected_sheet = _read_dataframe(
        source=source,
        filename=filename,
        sheet_name=sheet_name,
        nrows=200,
    )

    source_columns = list(df.columns)
    suggested_mapping = suggest_column_mapping(source_columns)

    active_date_col = (
        date_column.strip()
        if date_column and date_column.strip() in source_columns
        else suggested_mapping.get("date")
    )
    if active_date_col:
        date_inspection = inspect_date_series(
            df[active_date_col],
            column_name=active_date_col,
            date_format=date_format,
            preview_limit=sample_limit,
        )
    else:
        date_inspection = inspect_date_series(
            pd.Series([], dtype=object),
            column_name=None,
        )

    sample_rows = [
        {col: _serialize_preview_value(row[col]) for col in source_columns}
        for _, row in df.head(sample_limit).iterrows()
    ]

    return {
        "filename": Path(filename).name,
        "available_sheets": available_sheets,
        "selected_sheet": selected_sheet,
        "source_columns": source_columns,
        "sample_rows": sample_rows,
        "suggested_mapping": suggested_mapping,
        "field_specs": FIELD_SPECS,
        "date_inspection": date_inspection,
    }


def validate_required_columns(df: pd.DataFrame) -> None:
    """Ensure all required columns are present in the DataFrame."""
    missing = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing:
        raise DataValidationError(
            f"Missing required column(s): {', '.join(missing)}",
            errors=[f"Missing required column: '{col}'" for col in missing],
        )


def _format_row_errors(errors: list[str]) -> list[str]:
    """Cap error list length while preserving total error count visibility."""
    if len(errors) <= MAX_REPORTED_ERRORS:
        return errors
    omitted = len(errors) - MAX_REPORTED_ERRORS
    return [
        *errors[:MAX_REPORTED_ERRORS],
        f"...and {omitted} additional validation error(s).",
    ]


_CURRENCY_TOKEN_RE = re.compile(r"(₹|€|£|\$|\b(?:USD|INR|EUR|GBP|CAD|AUD)\b)", re.IGNORECASE)

_EXPLICIT_CURRENCY_MAP: dict[str, tuple[str | None, str]] = {
    "₹": ("₹", "INR"),
    "INR": ("₹", "INR"),
    "€": ("€", "EUR"),
    "EUR": ("€", "EUR"),
    "£": ("£", "GBP"),
    "GBP": ("£", "GBP"),
    "USD": ("$", "USD"),
    "CAD": ("$", "CAD"),
    "AUD": ("$", "AUD"),
}


def detect_currency_info(
    raw_df: pd.DataFrame, source_columns: list[str]
) -> dict[str, str | None]:
    """Detect currency symbols/codes without assuming '$' implies USD."""
    tokens_found: set[str] = set()
    for col in source_columns:
        if col not in raw_df.columns:
            continue
        series = raw_df[col]
        if pd.api.types.is_numeric_dtype(series):
            continue
        for val in series.dropna().head(200):
            for match in _CURRENCY_TOKEN_RE.findall(str(val)):
                token = match.upper() if match.isalpha() else match
                tokens_found.add(token)

    if not tokens_found:
        return {"symbol": None, "code": None, "status": "none", "label": "Unspecified"}

    # Normalize explicit codes/symbols
    resolved_codes: set[str] = set()
    has_bare_dollar = "$" in tokens_found
    for tok in tokens_found:
        if tok in _EXPLICIT_CURRENCY_MAP:
            resolved_codes.add(_EXPLICIT_CURRENCY_MAP[tok][1])

    if len(resolved_codes) > 1 or (has_bare_dollar and len(resolved_codes) == 1 and "USD" not in resolved_codes and "CAD" not in resolved_codes and "AUD" not in resolved_codes):
        return {
            "symbol": None,
            "code": None,
            "status": "mixed",
            "label": "Mixed currencies",
        }

    if len(resolved_codes) == 1:
        code = next(iter(resolved_codes))
        sym = next(v[0] for v in _EXPLICIT_CURRENCY_MAP.values() if v[1] == code)
        return {
            "symbol": sym,
            "code": code,
            "status": "detected",
            "label": f"{code} ({sym})" if sym else code,
        }

    # Only bare '$' was seen -> do NOT assume USD
    return {
        "symbol": "$",
        "code": None,
        "status": "ambiguous_symbol",
        "label": "$ (symbol only)",
    }


def _clean_currency_series(series: pd.Series) -> pd.Series:
    """Strip currency symbols/commas and coerce to numeric without fabricating missing values."""
    if pd.api.types.is_numeric_dtype(series):
        return pd.to_numeric(series, errors="coerce")
    cleaned = series.astype(str).str.replace(_CURRENCY_CLEAN_RE, "", regex=True).str.strip()
    cleaned = cleaned.where(~series.isna() & (cleaned != ""), other=pd.NA)
    return pd.to_numeric(cleaned, errors="coerce")


def _parse_date_series_vectorized(
    series: pd.Series, date_format: str | None = None
) -> pd.Series:
    """Vectorized date parsing preserving ISO dates and respecting DD/MM/YYYY vs MM/DD/YYYY."""
    if pd.api.types.is_datetime64_any_dtype(series):
        return series
    if date_format == "DD/MM/YYYY":
        return pd.to_datetime(series, errors="coerce", dayfirst=True, format="mixed")
    if date_format == "MM/DD/YYYY":
        return pd.to_datetime(series, errors="coerce", dayfirst=False, format="mixed")
    return pd.to_datetime(series, errors="coerce", format="mixed")


def _raise_if_validation_errors(
    cleaned: pd.DataFrame,
    string_cols: tuple[str, ...] | list[str],
    label_map: dict[str, str] | None,
    has_rev: bool,
    has_qty: bool,
    has_price: bool,
) -> None:
    """Run vectorized validation masks and only format error strings for invalid rows."""
    invalid_mask = cleaned["date"].isna().copy()
    for col in string_cols:
        invalid_mask |= cleaned[col].isna()

    if has_qty:
        qty = cleaned["quantity"]
        invalid_mask |= qty.isna() | (qty <= 0) | ((qty % 1) != 0)
    if has_price:
        price = cleaned["unit_price"]
        invalid_mask |= price.isna() | (price < 0)
    if has_rev:
        rev = cleaned["revenue"]
        invalid_mask |= rev.isna() | (rev < 0)

    if has_rev and has_qty and has_price:
        all_valid_nums = (
            cleaned["quantity"].notna()
            & cleaned["unit_price"].notna()
            & cleaned["revenue"].notna()
            & (cleaned["quantity"] > 0)
            & (cleaned["unit_price"] >= 0)
            & (cleaned["revenue"] >= 0)
        )
        expected = (cleaned["quantity"].astype(float) * cleaned["unit_price"].astype(float)).round(2)
        mismatch = all_valid_nums & ((cleaned["revenue"].astype(float) - expected).abs() > 0.02)
        invalid_mask |= mismatch

    if not invalid_mask.any():
        return

    invalid_indices = cleaned.index[invalid_mask]
    invalid_count = int(invalid_mask.sum())
    errors: list[str] = []

    def _col_label(canonical: str) -> str:
        if label_map is not None:
            return f"'{label_map[canonical]}' (mapped to '{canonical}')"
        return f"'{canonical}'"

    # Only iterate invalid rows, capped once we exceed MAX_REPORTED_ERRORS
    for idx in invalid_indices[: MAX_REPORTED_ERRORS + 1]:
        row = cleaned.loc[idx]
        row_num = int(idx) + 2 if isinstance(idx, int) else str(idx)

        for col in string_cols:
            if pd.isna(row[col]):
                errors.append(f"Row {row_num}: missing or empty {_col_label(col)}.")

        if pd.isna(row["date"]):
            errors.append(f"Row {row_num}: invalid or missing {_col_label('date')}.")

        q_val = row["quantity"] if has_qty else None
        p_val = row["unit_price"] if has_price else None
        r_val = row["revenue"] if has_rev else None

        if has_qty:
            if pd.isna(q_val):
                errors.append(f"Row {row_num}: invalid or missing {_col_label('quantity')}.")
            elif q_val <= 0 or q_val % 1 != 0:
                lbl = f"'{label_map['quantity']}'" if label_map else "'quantity'"
                errors.append(f"Row {row_num}: {lbl} must be a positive whole number (got {q_val}).")

        if has_price:
            if pd.isna(p_val):
                errors.append(f"Row {row_num}: invalid or missing {_col_label('unit_price')}.")
            elif p_val < 0:
                lbl = f"'{label_map['unit_price']}'" if label_map else "'unit_price'"
                errors.append(f"Row {row_num}: {lbl} cannot be negative (got {p_val}).")

        if has_rev:
            if pd.isna(r_val):
                errors.append(f"Row {row_num}: invalid or missing {_col_label('revenue')}.")
            elif r_val < 0:
                lbl = f"'{label_map['revenue']}'" if label_map else "'revenue'"
                errors.append(f"Row {row_num}: {lbl} cannot be negative (got {r_val}).")

        if (
            has_rev
            and has_qty
            and has_price
            and not pd.isna(q_val)
            and not pd.isna(p_val)
            and not pd.isna(r_val)
            and q_val > 0
            and p_val >= 0
            and r_val >= 0
        ):
            expected_rev = round(float(q_val) * float(p_val), 2)
            if abs(float(r_val) - expected_rev) > 0.02:
                if label_map:
                    errors.append(
                        f"Row {row_num}: '{label_map['revenue']}' ({r_val}) does not match "
                        f"{label_map['quantity']} * {label_map['unit_price']} ({expected_rev:.2f})."
                    )
                else:
                    errors.append(
                        f"Row {row_num}: 'revenue' ({r_val}) does not match "
                        f"quantity * unit_price ({expected_rev:.2f})."
                    )

    raise DataValidationError(
        f"Data validation failed with {invalid_count} invalid row(s).",
        errors=_format_row_errors(errors),
        invalid_records_count=invalid_count,
    )


def validate_and_clean_sales_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """Strict 10-column validation when no custom column_mapping is supplied."""
    validate_required_columns(df)
    cleaned = df.copy()

    for col in STRING_COLUMNS:
        series = cleaned[col]
        is_na = series.isna()
        cleaned[col] = series.astype(str).str.strip()
        cleaned.loc[is_na | (cleaned[col] == ""), col] = pd.NA

    cleaned["date"] = _parse_date_series_vectorized(cleaned["date"])
    for col in NUMERIC_COLUMNS:
        cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce")

    _raise_if_validation_errors(
        cleaned=cleaned,
        string_cols=STRING_COLUMNS,
        label_map=None,
        has_rev=True,
        has_qty=True,
        has_price=True,
    )

    cleaned["quantity"] = cleaned["quantity"].astype(int)
    cleaned["unit_price"] = cleaned["unit_price"].astype(float).round(2)
    cleaned["revenue"] = cleaned["revenue"].astype(float).round(2)
    return cleaned


def validate_and_clean_mapped_dataframe(
    df: pd.DataFrame,
    column_mapping: dict[str, str | None],
    date_format: str | None = None,
) -> tuple[pd.DataFrame, dict[str, bool]]:
    """Validate and normalize a flexibly mapped sales DataFrame."""
    try:
        resolved = validate_column_mapping(column_mapping, df.columns)
    except ValueError as exc:
        raise DataValidationError(str(exc), errors=[str(exc)]) from exc

    date_source = resolved["date"]
    date_info = inspect_date_series(
        df[date_source], column_name=date_source, date_format=date_format
    )
    if date_info["is_ambiguous"] and date_format not in {"DD/MM/YYYY", "MM/DD/YYYY"}:
        raise DataValidationError(
            f"Date column '{date_source}' contains ambiguous numeric dates (e.g., DD/MM/YYYY vs MM/DD/YYYY). "
            "Please confirm the date format before uploading.",
            errors=[
                f"Ambiguous date format detected in '{date_source}'. Confirm DD/MM/YYYY or MM/DD/YYYY."
            ],
        )

    effective_date_fmt = (
        date_format
        if date_format in {"DD/MM/YYYY", "MM/DD/YYYY"}
        else (
            str(date_info["detected_format"])
            if date_info["detected_format"] in {"DD/MM/YYYY", "MM/DD/YYYY"}
            else None
        )
    )

    cleaned = pd.DataFrame(index=df.index)
    for canonical, source_col in resolved.items():
        cleaned[canonical] = df[source_col]

    mapped_string_cols = [col for col in STRING_COLUMNS if col in resolved]
    for col in mapped_string_cols:
        series = cleaned[col]
        is_na = series.isna()
        cleaned[col] = series.astype(str).str.strip()
        cleaned.loc[is_na | (cleaned[col] == ""), col] = pd.NA

    cleaned["date"] = _parse_date_series_vectorized(
        cleaned["date"], date_format=effective_date_fmt
    )

    for col in NUMERIC_COLUMNS:
        if col in resolved:
            cleaned[col] = _clean_currency_series(cleaned[col])

    has_rev = "revenue" in resolved
    has_qty = "quantity" in resolved
    has_price = "unit_price" in resolved
    must_derive_rev = not has_rev and has_qty and has_price

    _raise_if_validation_errors(
        cleaned=cleaned,
        string_cols=mapped_string_cols,
        label_map=resolved,
        has_rev=has_rev,
        has_qty=has_qty,
        has_price=has_price,
    )

    if has_qty:
        cleaned["quantity"] = cleaned["quantity"].astype(int)
    if has_price:
        cleaned["unit_price"] = cleaned["unit_price"].astype(float).round(2)

    if must_derive_rev:
        cleaned["revenue"] = (
            cleaned["quantity"].astype(float) * cleaned["unit_price"].astype(float)
        ).round(2)
    else:
        cleaned["revenue"] = cleaned["revenue"].astype(float).round(2)

    has_order_id = "order_id" in resolved
    if not has_order_id:
        # Internal sequential row identifiers used solely for row counting, not business orders.
        cleaned["order_id"] = [f"ROW-{i:05d}" for i in range(1, len(cleaned) + 1)]

    capabilities = {
        "has_category": "category" in resolved,
        "has_customer": "customer_id" in resolved,
        "has_product": "product" in resolved,
        "has_quantity": has_qty,
        "has_order_status": "order_status" in resolved,
        "has_order_id": has_order_id,
    }
    return cleaned, capabilities


def exclude_cancelled_orders(df: pd.DataFrame) -> pd.DataFrame:
    """Return a copy of the DataFrame excluding cancelled orders if order_status exists."""
    if "order_status" not in df.columns:
        return df.copy()
    mask = df["order_status"].astype(str).str.strip().str.lower() != CANCELLED_STATUS
    return df.loc[mask].copy()


def calculate_business_revenue(df: pd.DataFrame) -> float:
    """Calculate total business revenue after excluding cancelled orders."""
    active_df = exclude_cancelled_orders(df)
    return round(float(active_df["revenue"].sum()), 2)


def process_sales_file(
    source: str | Path | BinaryIO | bytes,
    filename: str | None = None,
    column_mapping: dict[str, str | None] | None = None,
    date_format: str | None = None,
    sheet_name: str | None = None,
) -> ProcessedSalesData:
    """Load, validate, and process a CSV or Excel sales file."""
    raw_df, available_sheets, selected_sheet = _read_dataframe(
        source=source, filename=filename, sheet_name=sheet_name
    )

    if column_mapping is None:
        cleaned_df = validate_and_clean_sales_dataframe(raw_df)
        capabilities = {
            "has_category": True,
            "has_customer": True,
            "has_product": True,
            "has_quantity": True,
            "has_order_status": True,
            "has_order_id": True,
        }
        currency_cols = ["revenue", "unit_price"]
    else:
        cleaned_df, capabilities = validate_and_clean_mapped_dataframe(
            raw_df, column_mapping=column_mapping, date_format=date_format
        )
        currency_cols = [
            col_name
            for field_name in ("revenue", "unit_price")
            if (col_name := column_mapping.get(field_name))
        ]

    currency_info = detect_currency_info(raw_df, currency_cols)
    revenue_df = exclude_cancelled_orders(cleaned_df)
    excluded_count = len(cleaned_df) - len(revenue_df)
    total_revenue = round(float(revenue_df["revenue"].sum()), 2)
    duplicate_order_ids = (
        int(cleaned_df["order_id"].duplicated().sum())
        if capabilities.get("has_order_id", True) and "order_id" in cleaned_df.columns
        else 0
    )

    return ProcessedSalesData(
        all_records=cleaned_df,
        revenue_records=revenue_df,
        total_rows=len(cleaned_df),
        excluded_cancelled_count=excluded_count,
        total_business_revenue=total_revenue,
        capabilities=capabilities,
        selected_sheet=selected_sheet,
        available_sheets=tuple(available_sheets),
        currency_info=currency_info,
        duplicate_order_ids=duplicate_order_ids,
    )
