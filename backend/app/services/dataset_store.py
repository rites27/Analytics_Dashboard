"""In-memory temporary dataset store with TTL expiration and LRU memory/count limits."""

from __future__ import annotations

from collections import OrderedDict
from dataclasses import dataclass
import threading
import time
import uuid

from app.core.config import settings
from app.services.data_processor import ProcessedSalesData


@dataclass
class StoredDataset:
    """A temporarily cached dataset with its metadata, size, and access timestamps."""

    dataset_id: str
    filename: str
    data: ProcessedSalesData
    created_at: float
    expires_at: float
    last_accessed_at: float
    approx_bytes: int


class InMemoryDatasetStore:
    """Thread-safe in-memory store for temporary uploaded datasets with LRU eviction."""

    def __init__(
        self,
        default_ttl_seconds: int = settings.DATASET_TTL_SECONDS,
        max_datasets: int = settings.MAX_CACHED_DATASETS,
        max_memory_bytes: int = settings.MAX_CACHE_MEMORY_BYTES,
    ) -> None:
        self._default_ttl_seconds = default_ttl_seconds
        self._max_datasets = max_datasets
        self._max_memory_bytes = max_memory_bytes
        self._lock = threading.Lock()
        self._store: OrderedDict[str, StoredDataset] = OrderedDict()

    def _prune_expired_locked(self, now: float) -> None:
        expired_ids = [
            key for key, item in self._store.items() if item.expires_at <= now
        ]
        for key in expired_ids:
            del self._store[key]

    def _total_bytes_locked(self) -> int:
        return sum(item.approx_bytes for item in self._store.values())

    def _evict_lru_if_needed_locked(self, incoming_bytes: int) -> None:
        while self._store and (
            len(self._store) >= self._max_datasets
            or (self._total_bytes_locked() + incoming_bytes) > self._max_memory_bytes
        ):
            self._store.popitem(last=False)

    def save(
        self,
        filename: str,
        data: ProcessedSalesData,
        ttl_seconds: int | None = None,
    ) -> StoredDataset:
        """Store processed dataset in memory using full UUID and return its record."""
        now = time.monotonic()
        ttl = ttl_seconds if ttl_seconds is not None else self._default_ttl_seconds
        dataset_id = uuid.uuid4().hex
        approx_bytes = int(data.all_records.memory_usage(deep=True).sum())

        record = StoredDataset(
            dataset_id=dataset_id,
            filename=filename,
            data=data,
            created_at=now,
            expires_at=now + ttl,
            last_accessed_at=now,
            approx_bytes=approx_bytes,
        )
        with self._lock:
            self._prune_expired_locked(now)
            self._evict_lru_if_needed_locked(approx_bytes)
            self._store[dataset_id] = record
        return record

    def get(self, dataset_id: str) -> StoredDataset | None:
        """Retrieve a non-expired dataset by ID and refresh its LRU timestamp."""
        now = time.monotonic()
        with self._lock:
            self._prune_expired_locked(now)
            record = self._store.get(dataset_id)
            if record is not None:
                record.last_accessed_at = now
                self._store.move_to_end(dataset_id)
            return record

    def clear(self) -> None:
        """Remove all datasets from memory."""
        with self._lock:
            self._store.clear()


dataset_store = InMemoryDatasetStore()


def build_dataset_summary(
    processed: ProcessedSalesData, filename: str
) -> dict[str, object]:
    """Build a consistent summary payload for both uploaded and demo datasets."""
    all_df = processed.all_records
    has_category = processed.capabilities.get("has_category", "category" in all_df.columns)
    has_customer = processed.capabilities.get("has_customer", "customer_id" in all_df.columns)

    categories = (
        sorted(all_df["category"].unique().tolist())
        if has_category and "category" in all_df.columns
        else []
    )
    unique_customers = (
        int(all_df["customer_id"].nunique())
        if has_customer and "customer_id" in all_df.columns
        else None
    )

    unmapped_fields = [
        field_name
        for cap_key, field_name in (
            ("has_customer", "customer_id"),
            ("has_category", "category"),
            ("has_product", "product"),
            ("has_order_id", "order_id"),
            ("has_order_status", "order_status"),
        )
        if not processed.capabilities.get(cap_key, True)
    ]

    return {
        "filename": filename,
        "selected_sheet": processed.selected_sheet,
        "available_sheets": list(processed.available_sheets),
        "capabilities": dict(processed.capabilities),
        "currency_info": dict(processed.currency_info),
        "data_quality": {
            "total_records": processed.total_rows,
            "valid_records": len(processed.revenue_records),
            "cancelled_records": processed.excluded_cancelled_count,
            "invalid_records": 0,
            "duplicate_order_ids": processed.duplicate_order_ids,
            "unmapped_fields": unmapped_fields,
        },
        "total_rows": processed.total_rows,
        "active_orders": len(processed.revenue_records),
        "excluded_cancelled_count": processed.excluded_cancelled_count,
        "total_business_revenue": processed.total_business_revenue,
        "unique_customers": unique_customers,
        "categories": categories,
        "date_range": {
            "start": all_df["date"].min().date().isoformat(),
            "end": all_df["date"].max().date().isoformat(),
        },
    }


def store_and_summarize_dataset(
    processed: ProcessedSalesData, filename: str
) -> dict[str, object]:
    """Store processed dataset in memory and return standard API response."""
    stored = dataset_store.save(filename=filename, data=processed)
    return {
        "dataset_id": stored.dataset_id,
        "expires_in_seconds": settings.DATASET_TTL_SECONDS,
        "summary": build_dataset_summary(processed, filename=filename),
    }
