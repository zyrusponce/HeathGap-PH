from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_dataset, get_repository, get_settings
from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.data.repository import DatasetRepository
from app.models import ReloadResponse, ResponseMeta, ValidationResponse
from app.services.analytics import dataset_summary, response_meta
from app.services.assessment import validation_response

router = APIRouter(prefix="/data", tags=["data"])


@router.get("/summary", response_model=ResponseMeta)
def data_summary(
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> ResponseMeta:
    return response_meta(dataset, settings)


@router.get("/validation-report", response_model=ValidationResponse)
def data_validation_report(
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> ValidationResponse:
    return validation_response(dataset, settings)


@router.post("/reload", response_model=ReloadResponse)
def reload_data(
    repository: DatasetRepository = Depends(get_repository),
) -> ReloadResponse:
    dataset, changed = repository.reload()
    return ReloadResponse(
        reloaded=True,
        changed=changed,
        summary=dataset_summary(dataset),
        loaded_at=dataset.loaded_at,
    )
