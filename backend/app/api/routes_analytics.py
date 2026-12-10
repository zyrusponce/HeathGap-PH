from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_dataset, get_settings
from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.models import (
    AccessibilityResponse,
    DashboardResponse,
    GapResponse,
    PopulationResponse,
)
from app.services.analytics import (
    accessibility_response,
    dashboard_response,
    gap_response,
    population_response,
)

router = APIRouter(tags=["analysis"])


@router.get("/dashboard/overview", response_model=DashboardResponse)
def dashboard_overview(
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> DashboardResponse:
    return dashboard_response(dataset, settings)


@router.get("/analysis/population", response_model=PopulationResponse)
def analysis_population(
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> PopulationResponse:
    return population_response(dataset, settings)


@router.get("/analysis/gaps", response_model=GapResponse)
def analysis_gaps(
    population_per_facility_benchmark: int | None = Query(
        default=None,
        ge=1_000,
        le=10_000_000,
        description=(
            "Optional residents-per-public-hospital planning benchmark. When omitted, the "
            "configured demonstration assumption (100,000) is used."
        ),
    ),
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> GapResponse:
    return gap_response(dataset, settings, population_per_facility_benchmark)


@router.get("/analysis/accessibility", response_model=AccessibilityResponse)
def analysis_accessibility(
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> AccessibilityResponse:
    return accessibility_response(dataset, settings)
