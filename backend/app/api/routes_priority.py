from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query

from app.api.deps import get_dataset, get_settings
from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.models import PriorityMethodology, PriorityResponse
from app.services.analytics import benchmark_info, lgu_metrics, response_meta
from app.services.priority import (
    DEFAULT_THRESHOLDS,
    DEFAULT_WEIGHTS,
    compute_priority,
    priority_counts,
)

router = APIRouter(prefix="/priority", tags=["priority"])


@router.get("/rankings", response_model=PriorityResponse)
def priority_rankings(
    population_per_facility_benchmark: int | None = Query(
        default=None,
        ge=1_000,
        le=10_000_000,
    ),
    weight_population_per_hospital: float = Query(
        default=DEFAULT_WEIGHTS["population_per_hospital"], ge=0, le=1
    ),
    weight_facility_gap: float = Query(
        default=DEFAULT_WEIGHTS["facility_gap"], ge=0, le=1
    ),
    weight_zero_facility: float = Query(
        default=DEFAULT_WEIGHTS["zero_facility"], ge=0, le=1
    ),
    critical_threshold: float = Query(
        default=DEFAULT_THRESHOLDS["critical"], ge=0, le=100
    ),
    high_threshold: float = Query(default=DEFAULT_THRESHOLDS["high"], ge=0, le=100),
    moderate_threshold: float = Query(
        default=DEFAULT_THRESHOLDS["moderate"], ge=0, le=100
    ),
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> PriorityResponse:
    benchmark = benchmark_info(settings, population_per_facility_benchmark)
    metrics = lgu_metrics(dataset, benchmark.population_per_facility)
    weights = {
        "population_per_hospital": weight_population_per_hospital,
        "facility_gap": weight_facility_gap,
        "zero_facility": weight_zero_facility,
    }
    thresholds = {
        "critical": critical_threshold,
        "high": high_threshold,
        "moderate": moderate_threshold,
    }
    try:
        result = compute_priority(metrics, weights, thresholds)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    rows = result["rows"]
    applied = result["weights"]
    methodology = PriorityMethodology(
        summary=(
            "Each LGU is scored from 0 to 100 using public hospitals only. Higher scores "
            "indicate a larger relative public healthcare gap and are ranked first."
        ),
        normalization=(
            "Population per public hospital and the public hospital gap are min-max "
            "normalized to 0-100 across the evaluated LGUs. The zero-facility flag is "
            "already 0 or 100, so it is not normalized."
        ),
        formula=(
            f"score = {applied['population_per_hospital'] * 100:.1f}% × normalized "
            "population per public hospital + "
            f"{applied['facility_gap'] * 100:.1f}% × normalized public hospital gap + "
            f"{applied['zero_facility'] * 100:.1f}% × zero-facility flag (100 if no "
            "public hospital). Weights are normalized to sum to 1.0."
        ),
        thresholds=result["thresholds"],
        caveats=[
            "This is a relative prioritization among the LGUs present in the workbook, not a province-wide official ranking.",
            "Only public hospitals are counted; primary-care facilities, private hospitals, beds, and workforce are absent.",
            "The facility-gap benchmark is a planning assumption, not an official DOH standard.",
            "Population per public hospital uses max(public hospitals, 1), so an LGU with no public hospital keeps its full population burden.",
            "The scores do not measure health outcomes, disease burden, or travel time.",
            "Changing weights or thresholds can change the ranking; the applied values are returned with every response.",
        ],
    )
    return PriorityResponse(
        meta=response_meta(dataset, settings, benchmark=benchmark),
        benchmark=benchmark,
        weights=result["weights"],
        thresholds=result["thresholds"],
        methodology=methodology,
        summary=priority_counts(rows),
        rows=rows,
    )
