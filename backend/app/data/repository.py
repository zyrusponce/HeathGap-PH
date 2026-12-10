from __future__ import annotations

import threading
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from app.data.excel_loader import LoadedDataset, WorkbookLoadError, load_workbook_dataset


@dataclass
class _CacheEntry:
    dataset: LoadedDataset
    mtime_ns: int
    size: int


class DatasetRepository:
    """Thread-safe workbook cache that reloads when the file changes."""

    def __init__(self, path: Path, *, reload_on_file_change: bool = True) -> None:
        self._path = path
        self._reload_on_file_change = reload_on_file_change
        self._lock = threading.RLock()
        self._cache: _CacheEntry | None = None

    @property
    def path(self) -> Path:
        return self._path

    def _stat_key(self) -> tuple[int, int]:
        stat = self._path.stat()
        return stat.st_mtime_ns, stat.st_size

    def get(self, *, force_reload: bool = False) -> LoadedDataset:
        with self._lock:
            if not self._path.exists():
                raise WorkbookLoadError(
                    f"Workbook not found at {self._path}. Set HEALTHGAP_WORKBOOK_PATH."
                )

            mtime_ns, size = self._stat_key()
            if (
                not force_reload
                and self._cache is not None
                and (not self._reload_on_file_change or (self._cache.mtime_ns, self._cache.size) == (mtime_ns, size))
            ):
                return self._cache.dataset

            dataset = load_workbook_dataset(self._path)
            self._cache = _CacheEntry(dataset=dataset, mtime_ns=mtime_ns, size=size)
            return dataset

    def reload(self) -> tuple[LoadedDataset, bool]:
        with self._lock:
            previous_hash = self._cache.dataset.sha256 if self._cache is not None else None
            dataset = self.get(force_reload=True)
            return dataset, previous_hash != dataset.sha256

    def cache_status(self) -> dict[str, object]:
        with self._lock:
            if self._cache is None:
                return {"cached": False, "loaded_at": None, "sha256": None}
            return {
                "cached": True,
                "loaded_at": self._cache.dataset.loaded_at.isoformat(),
                "sha256": self._cache.dataset.sha256,
                "path": str(self._path),
                "now": datetime.now(timezone.utc).isoformat(),
            }
