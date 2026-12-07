"""Dataset preview and upload endpoints."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.core.config import settings
from app.services.data_processor import (
    DataValidationError,
    inspect_sales_preview,
    process_sales_file,
)
from app.services.dataset_store import store_and_summarize_dataset

router = APIRouter(tags=["upload"])


async def _read_and_validate_upload(file: UploadFile) -> tuple[str, bytes]:
    """Validate uploaded filename, extension, non-empty content, and size limit."""
    filename = (file.filename or "").strip()
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": "No file name provided."},
        )

    suffix = Path(filename).suffix.lower()
    if suffix not in settings.ALLOWED_UPLOAD_EXTENSIONS:
        allowed = ", ".join(settings.ALLOWED_UPLOAD_EXTENSIONS)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": f"Unsupported file type '{suffix or 'unknown'}'. Allowed types: {allowed}."
            },
        )

    content = await file.read()
    await file.close()

    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": "Uploaded file is empty."},
        )

    if len(content) > settings.MAX_UPLOAD_SIZE_BYTES:
        max_mb = settings.MAX_UPLOAD_SIZE_BYTES / (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail={
                "message": f"File exceeds maximum allowed size of {max_mb:.1f} MB."
            },
        )

    return filename, content


@router.post("/upload/preview")
async def preview_dataset(
    file: UploadFile = File(...),
    sheet_name: str | None = Form(default=None),
    date_column: str | None = Form(default=None),
    date_format: str | None = Form(default=None),
) -> dict[str, object]:
    """Inspect headers, sample rows, sheets, suggested mapping, and date ambiguity."""
    filename, content = await _read_and_validate_upload(file)

    try:
        return inspect_sales_preview(
            source=content,
            filename=filename,
            sheet_name=sheet_name,
            date_column=date_column,
            date_format=date_format,
        )
    except DataValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=exc.to_dict(),
        ) from exc


@router.post("/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    column_mapping: str | None = Form(default=None),
    date_format: str | None = Form(default=None),
    sheet_name: str | None = Form(default=None),
) -> dict[str, object]:
    """Upload, validate, and temporarily cache a CSV or XLSX sales dataset."""
    filename, content = await _read_and_validate_upload(file)

    parsed_mapping: dict[str, str | None] | None = None
    if column_mapping is not None and column_mapping.strip() != "":
        try:
            raw_obj = json.loads(column_mapping)
            if not isinstance(raw_obj, dict):
                raise ValueError("column_mapping must be a JSON object.")
            parsed_mapping = {str(k): (None if v is None else str(v)) for k, v in raw_obj.items()}
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"message": f"Invalid column_mapping JSON: {exc}"},
            ) from exc

    if date_format is not None and date_format not in {"DD/MM/YYYY", "MM/DD/YYYY", "ISO", ""}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": "date_format must be 'DD/MM/YYYY', 'MM/DD/YYYY', or 'ISO'."},
        )

    try:
        processed = process_sales_file(
            content,
            filename=filename,
            column_mapping=parsed_mapping,
            date_format=date_format or None,
            sheet_name=sheet_name or None,
        )
    except DataValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=exc.to_dict(),
        ) from exc

    return store_and_summarize_dataset(processed, filename=filename)
