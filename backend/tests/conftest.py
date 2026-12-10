from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.data.excel_loader import load_workbook_dataset
from app.data.repository import DatasetRepository
from app.main import app


@pytest.fixture(scope="session")
def dataset():
    settings = Settings()
    return load_workbook_dataset(settings.resolve_workbook_path())


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def repository():
    return DatasetRepository(Settings().resolve_workbook_path())
