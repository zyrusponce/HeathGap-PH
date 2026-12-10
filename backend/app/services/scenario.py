from __future__ import annotations

import pandas as pd

from app.config import Settings
from app.models import (
    LguReference,
    ScenarioDelta,
    ScenarioMetrics,
    ScenarioProvinceImpact,
    ScenarioRequest,
    ScenarioResponse,
)
from app.services.analytics import benchmark_info, lgu_metrics, response_meta
from app.services.priority import (
    DEFAULT_THRESHOLDS,
    DEFAULT_WEIGHTS,
    compute_priority,
)

UNSUPPORTED_REASONS: dict[str, tuple[str, list[str]]] = {
    "expand_facility": (
        "Expanding an existing hospital cannot be quantified because the workbook has no "
        "bed, workforce, service, or capacity fields. Only the number of public hospitals "
        "is available for simulation.",
        [
            "bed count",
            "workforce count",
            "service offerings",
            "facility capacity",
        ],
    ),
    "add_personnel": (
        "Adding personnel cannot be quantified because the workbook has no workforce counts "
        "or staffing standards.",
        ["doctor count", "nurse count", "midwife count", "staffing standard"],
    ),
    "add_beds": (
        "Adding beds cannot be quantified because the workbook has no bed counts or "
        "bed-capacity standards.",
        ["bed count", "bed occupancy", "bed-capacity standard"],
    ),
}


def _priority_lookup(priority_result: dict) -> dict[str, dict]:
    return {row.lgu_id: {"row": row, "rank": row.rank, "score": row.score} for row in priority_result["rows"]}


def _scenario_metrics(metrics_row: pd.Series, priority_row) -> ScenarioMetrics:
    return ScenarioMetrics(
        lgu_id=str(metrics_row["id"]),
        name=str(metrics_row["name"]),
        population=int(metrics_row["population"]),
        public_hospital_count=int(metrics_row["public_hospital_count"]),
        population_per_public_hospital=(
            round(float(metrics_row["population_per_public_hospital"]), 2)
            if pd.notna(metrics_row["population_per_public_hospital"])
            else None
        ),
        public_hospitals_per_10k=round(
            float(metrics_row["public_hospitals_per_10k"]), 4
        ),
        required_facilities=int(metrics_row["required_facilities"]),
        facility_gap=int(metrics_row["facility_gap"]),
        gap_ratio_pct=round(float(metrics_row["gap_ratio_pct"]), 2),
        priority_score=priority_row.score,
        priority_classification=priority_row.classification,
        rank=priority_row.rank,
    )


def run_scenario(
    dataset,
    settings: Settings,
    request: ScenarioRequest,
) -> ScenarioResponse:
    benchmark = benchmark_info(settings, request.population_per_facility_benchmark)
    baseline_metrics = lgu_metrics(dataset, benchmark.population_per_facility)
    if baseline_metrics.empty:
        raise KeyError(f"LGU '{request.lgu_id}' was not found.")

    matching = baseline_metrics[baseline_metrics["id"] == request.lgu_id]
    if matching.empty:
        raise KeyError(f"LGU '{request.lgu_id}' was not found.")
    baseline_row = matching.iloc[0]

    baseline_priority = compute_priority(
        baseline_metrics, DEFAULT_WEIGHTS, DEFAULT_THRESHOLDS
    )
    baseline_lookup = _priority_lookup(baseline_priority)
    baseline_priority_row = baseline_lookup[request.lgu_id]["row"]
    baseline = _scenario_metrics(baseline_row, baseline_priority_row)

    affected_lgu = LguReference(
        id=str(baseline_row["id"]),
        name=str(baseline_row["name"]),
        population=int(baseline_row["population"]),
    )

    if request.intervention in UNSUPPORTED_REASONS:
        reason, missing = UNSUPPORTED_REASONS[request.intervention]
        return ScenarioResponse(
            meta=response_meta(dataset, settings, benchmark=benchmark),
            supported=False,
            intervention=request.intervention,
            applied_count=0,
            reason=reason,
            missing_fields=missing,
            affected_lgu=affected_lgu,
            baseline=baseline,
            assumptions=[
                f"Baseline uses the configured benchmark of "
                f"{benchmark.population_per_facility:,} residents per public hospital.",
            ],
            limitations=[
                "No proposed state can be estimated from the available columns. "
                "The response reports the baseline only.",
            ],
        )

    current_count = int(baseline_row["public_hospital_count"])
    if request.intervention == "add_facility":
        applied_count = request.count
        proposed_count = current_count + applied_count
    else:  # remove_facility
        if request.count > current_count:
            raise ValueError(
                f"Cannot remove {request.count} hospital(s); {affected_lgu.name} has "
                f"only {current_count} listed public hospital(s)."
            )
        applied_count = request.count
        proposed_count = current_count - applied_count

    overrides = {request.lgu_id: proposed_count}
    proposed_metrics = lgu_metrics(
        dataset,
        benchmark.population_per_facility,
        hospital_count_overrides=overrides,
    )
    proposed_priority = compute_priority(
        proposed_metrics, DEFAULT_WEIGHTS, DEFAULT_THRESHOLDS
    )
    proposed_lookup = _priority_lookup(proposed_priority)
    proposed_row = proposed_metrics[proposed_metrics["id"] == request.lgu_id].iloc[0]
    proposed_priority_row = proposed_lookup[request.lgu_id]["row"]
    proposed = _scenario_metrics(proposed_row, proposed_priority_row)

    baseline_per_hospital = baseline.population_per_public_hospital
    proposed_per_hospital = proposed.population_per_public_hospital
    per_hospital_delta = (
        round(proposed_per_hospital - baseline_per_hospital, 2)
        if proposed_per_hospital is not None and baseline_per_hospital is not None
        else None
    )
    delta = ScenarioDelta(
        public_hospital_count=float(
            proposed.public_hospital_count - baseline.public_hospital_count
        ),
        population_per_public_hospital=per_hospital_delta,
        public_hospitals_per_10k=round(
            proposed.public_hospitals_per_10k - baseline.public_hospitals_per_10k, 4
        ),
        facility_gap=float(proposed.facility_gap - baseline.facility_gap),
        gap_ratio_pct=round(proposed.gap_ratio_pct - baseline.gap_ratio_pct, 2),
        priority_score=round(proposed.priority_score - baseline.priority_score, 2),
        rank_change=int(baseline.rank - proposed.rank),
    )

    total_population = int(proposed_metrics["population"].sum())
    total_hospitals = int(proposed_metrics["public_hospital_count"].sum())
    total_required = int(proposed_metrics["required_facilities"].sum())
    total_gap = int(proposed_metrics["facility_gap"].sum())
    province = ScenarioProvinceImpact(
        public_hospital_count=total_hospitals,
        population_per_public_hospital=(
            round(total_population / total_hospitals, 2) if total_hospitals else None
        ),
        public_hospitals_per_10k=(
            round(total_hospitals / total_population * 10_000, 4)
            if total_population
            else 0.0
        ),
        total_required_facilities=total_required,
        total_facility_gap=total_gap,
    )

    intervention_text = (
        f"adds {applied_count} hypothetical public hospital(s)"
        if request.intervention == "add_facility"
        else f"removes {applied_count} public hospital(s) from the count"
    )
    return ScenarioResponse(
        meta=response_meta(dataset, settings, benchmark=benchmark),
        supported=True,
        intervention=request.intervention,
        applied_count=applied_count,
        affected_lgu=affected_lgu,
        baseline=baseline,
        proposed=proposed,
        delta=delta,
        province=province,
        assumptions=[
            f"The scenario {intervention_text} for {affected_lgu.name} only.",
            "No population change is assumed.",
            "All other LGUs keep their current public hospital counts.",
            f"The gap calculation uses {benchmark.population_per_facility:,} residents per "
            "public hospital as the planning benchmark.",
            "Priority scores use the backend's default normalized weights: "
            "50% population per public hospital, 30% public hospital gap, and "
            "20% zero-facility flag.",
        ],
        limitations=[
            "The scenario changes a facility count only. It does not estimate beds, staff, "
            "services, utilization, or health outcomes.",
            "It does not estimate travel time, catchment area, or actual patient demand.",
            "A hypothetical facility is assumed to be a public hospital with the same "
            "planning-benchmark meaning as the facilities already listed.",
        ],
    )
