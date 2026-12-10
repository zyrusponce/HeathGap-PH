from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_dataset, get_settings
from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.models import ScenarioRequest, ScenarioResponse
from app.services.scenario import run_scenario

router = APIRouter(prefix="/scenarios", tags=["scenarios"])


@router.post("/compare", response_model=ScenarioResponse)
def compare_scenario(
    request: ScenarioRequest,
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> ScenarioResponse:
    try:
        return run_scenario(dataset, settings, request)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
