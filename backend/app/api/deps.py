from __future__ import annotations

from functools import lru_cache

from fastapi import Depends

from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.data.repository import DatasetRepository


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


@lru_cache(maxsize=1)
def get_repository() -> DatasetRepository:
    settings = get_settings()
    return DatasetRepository(
        settings.resolve_workbook_path(),
        reload_on_file_change=settings.reload_on_file_change,
    )


def get_dataset(
    repository: DatasetRepository = Depends(get_repository),
) -> LoadedDataset:
    return repository.get()
