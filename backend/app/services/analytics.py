from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

import pandas as pd

from app.config import Settings
from app.data.geospatial import (
    COORDINATES_NOTE,
    REFERENCE_SOURCE,
    hospital_coordinate_coverage,
    hospital_coordinates,
)
from app.models import (
    AccessibilityAnalysis,
    AccessibilityResponse,
    BenchmarkInfo,
    Capabilities,
    Capability,
    ClassificationCount,
    DashboardResponse,
    DataQualityCounts,
    DatasetSummary,
    FacilityOut,
    GapAnalysis,
    GapResponse,
    GapRow,
    GapSummary,
    LguOut,
    LguReference,
    PopulationAnalysis,
    PopulationResponse,
    PopulationRow,
    PrioritySummary,
    ProvinceSummary,
    ResponseMeta,
    SourceRef,
)
from app.services.priority import (
    DEFAULT_THRESHOLDS,
    DEFAULT_WEIGHTS,
    compute_priority,
    priority_counts,
)

GEOGRAPHIC_NOTE = (
    "The workbook identifies city/municipality only. No barangay names or barangay-level "
    "population records are available."
)


def _round(value: float | None, digits: int = 2) -> float | None:
    return None if value is None else round(float(value), digits)


def _py_int(value: Any) -> int:
    return int(value)


def _py_float(value: Any, digits: int = 2) -> float:
    return round(float(value), digits)


def benchmark_info(settings: Settings, override: int | None = None) -> BenchmarkInfo:
    if override is None:
        return BenchmarkInfo(
            population_per_facility=settings.default_population_per_facility_benchmark,
            source="configured_assumption",
            note=settings.benchmark_note,
        )
    return BenchmarkInfo(
        population_per_facility=override,
        source="user_supplied",
        note="User-supplied benchmark for this request only; it was not stored.",
    )


def dataset_summary(dataset) -> DatasetSummary:
    return DatasetSummary(
        file_name=dataset.path.name,
        sha256=dataset.sha256,
        size_bytes=dataset.size_bytes,
        modified_at=dataset.modified_at,
        loaded_at=dataset.loaded_at,
        worksheets=dataset.worksheets,
        source_title=dataset.source_title,
        source_note=dataset.source_note,
        lgu_count=int(len(dataset.lgus)),
        public_hospital_count=int(len(dataset.facilities)),
        total_population=int(dataset.total_population),
        coverage_note=(
            f"The workbook supplies {len(dataset.lgus)} city/municipality population records "
            f"and {len(dataset.facilities)} public hospital directory rows. It does not "
            "establish that these are all LGUs or all health facilities in Bulacan."
        ),
    )


def capabilities(dataset) -> Capabilities:
    has_population = not dataset.lgus.empty and dataset.total_population > 0
    has_directory = not dataset.facilities.empty
    has_linked = (
        not dataset.facilities.empty
        and dataset.facilities["lgu_id"].notna().any()
        and has_population
    )
    matched_coordinates, hospital_total = hospital_coordinate_coverage(dataset.facilities)
    unavailable_geo = (
        f"{hospital_total - matched_coordinates} of {hospital_total} workbook hospitals could "
        "not be matched to the supplemental coordinates, so those markers stay off the map."
    )
    unavailable_barangay = (
        "The workbook contains city/municipality records only; no barangay identifiers or "
        "barangay-level population data are present."
    )
    unavailable_capacity = (
        "The workbook has no bed, workforce, service, or daily-capacity fields."
    )

    return Capabilities(
        population=Capability(
            available=has_population,
            reason=None if has_population else "No usable LGU population records were loaded.",
        ),
        public_hospital_directory=Capability(
            available=has_directory,
            reason=None if has_directory else "No public hospital directory rows were recognized.",
        ),
        facility_counts=Capability(
            available=has_linked,
            reason=None
            if has_linked
            else "Facility rows could not be linked to LGU population records.",
        ),
        geographic_coordinates=Capability(
            available=matched_coordinates > 0, reason=None if matched_coordinates > 0 else unavailable_geo
        ),
        barangay_level=Capability(available=False, reason=unavailable_barangay),
        facility_services=Capability(
            available=False,
            reason="No service-offering column is present in the workbook.",
        ),
        facility_capacity=Capability(available=False, reason=unavailable_capacity),
        beds=Capability(
            available=False,
            reason="No bed-count column is present in the workbook.",
        ),
        workforce=Capability(
            available=False,
            reason="No doctor, nurse, midwife, or other workforce counts are present.",
        ),
        travel_time=Capability(
            available=False,
            reason=(
                "Travel time requires mappable facility and community coordinates plus a "
                "verified road network. The workbook supplies neither."
            ),
        ),
        scenario_add_facility=Capability(
            available=has_linked,
            reason=None
            if has_linked
            else "Adding a hypothetical hospital requires linked LGU and facility counts.",
        ),
        scenario_remove_facility=Capability(
            available=has_linked,
            reason=None
            if has_linked
            else "Removing a hypothetical hospital requires linked LGU and facility counts.",
        ),
        scenario_expand_existing=Capability(
            available=False,
            reason=(
                "Expanding an existing hospital cannot be quantified without bed, workforce, "
                "service, or capacity data."
            ),
        ),
        scenario_add_personnel=Capability(
            available=False,
            reason="No workforce counts or staffing standards are present in the workbook.",
        ),
        scenario_add_beds=Capability(
            available=False,
            reason="No bed counts or bed-capacity standards are present in the workbook.",
        ),
    )


def limitations(dataset) -> list[str]:
    return [
        "Only public hospitals listed in the workbook are counted. Rural health units, "
        "health centers, private hospitals, and other facilities are not included.",
        "Population and facility counts are at city/municipality level. Barangay-level "
        "underserved communities cannot be identified from this workbook.",
        COORDINATES_NOTE + " No road network or travel-time matrix is present, so "
        "accessibility and travel-time calculations stay unavailable.",
        "No bed counts, workforce counts, service offerings, or facility capacity are present. "
        "Capacity, staffing, expansion, and bed scenarios cannot be quantified.",
        "The 14 LGUs represented are only those with population records in the workbook. This "
        "is not proof of complete province-wide coverage.",
        "The population figures are taken from the workbook's 2024 PSA Census column. Verify "
        "them against the cited source before using results for an official decision.",
        "The facility-gap benchmark is a configurable planning assumption, not an official DOH "
        "standard or a value supplied by the workbook.",
    ]


def response_meta(
    dataset,
    settings: Settings,
    *,
    benchmark: BenchmarkInfo | None = None,
) -> ResponseMeta:
    return ResponseMeta(
        dataset=dataset_summary(dataset),
        capabilities=capabilities(dataset),
        limitations=limitations(dataset),
        benchmark=benchmark,
        generated_at=datetime.now(timezone.utc),
    )


def lgu_metrics(
    dataset,
    benchmark: int,
    *,
    hospital_count_overrides: dict[str, int] | None = None,
) -> pd.DataFrame:
    columns = [
        "id",
        "name",
        "short_name",
        "type",
        "province",
        "population",
        "public_hospital_count",
        "population_per_public_hospital",
        "public_hospitals_per_10k",
        "population_share_pct",
        "required_facilities",
        "facility_gap",
        "gap_ratio_pct",
        "additional_residents_above_benchmark",
        "coverage_status",
        "source_sheet",
        "source_row",
    ]
    if dataset.lgus.empty:
        return pd.DataFrame(columns=columns)

    frame = dataset.lgus.copy()
    base_counts = (
        dataset.facilities.dropna(subset=["lgu_id"]).groupby("lgu_id").size().to_dict()
        if not dataset.facilities.empty
        else {}
    )
    overrides = hospital_count_overrides or {}

    counts: list[int] = []
    for lgu_id in frame["id"].tolist():
        count = int(overrides.get(lgu_id, base_counts.get(lgu_id, 0)))
        counts.append(max(count, 0))
    frame["public_hospital_count"] = counts

    frame["public_hospital_count"] = frame["public_hospital_count"].astype(int)
    frame["population"] = frame["population"].astype(int)
    total_population = int(frame["population"].sum())
    frame["population_share_pct"] = (
        frame["population"] / total_population * 100 if total_population else 0.0
    )
    frame["population_per_public_hospital"] = frame.apply(
        lambda row: float(row["population"]) / row["public_hospital_count"]
        if row["public_hospital_count"] > 0
        else None,
        axis=1,
    )
    frame["public_hospitals_per_10k"] = frame.apply(
        lambda row: float(row["public_hospital_count"]) / row["population"] * 10_000
        if row["population"] > 0
        else 0.0,
        axis=1,
    )
    frame["required_facilities"] = frame["population"].apply(
        lambda value: int(math.ceil(value / benchmark)) if benchmark > 0 else 0
    )
    frame["facility_gap"] = (
        frame["required_facilities"] - frame["public_hospital_count"]
    ).clip(lower=0).astype(int)
    frame["gap_ratio_pct"] = frame.apply(
        lambda row: float(row["facility_gap"]) / float(row["required_facilities"]) * 100
        if row["required_facilities"] > 0
        else 0.0,
        axis=1,
    )
    frame["additional_residents_above_benchmark"] = frame.apply(
        lambda row: max(
            int(row["population"])
            - int(row["public_hospital_count"]) * int(benchmark),
            0,
        ),
        axis=1,
    )
    frame["coverage_status"] = frame.apply(
        lambda row: "no_public_hospital"
        if row["public_hospital_count"] == 0
        else ("below_benchmark" if row["facility_gap"] > 0 else "meets_benchmark"),
        axis=1,
    )
    return frame


def build_lgu_out(row: pd.Series) -> LguOut:
    return LguOut(
        id=str(row["id"]),
        name=str(row["name"]),
        short_name=str(row["short_name"]),
        type=str(row["type"]),
        province=str(row["province"]),
        population=int(row["population"]),
        public_hospital_count=int(row["public_hospital_count"]),
        population_per_public_hospital=_round(row["population_per_public_hospital"]),
        public_hospitals_per_10k=_py_float(row["public_hospitals_per_10k"], 4),
        population_share_pct=_py_float(row["population_share_pct"], 2),
        source=SourceRef(sheet=str(row["source_sheet"]), row=int(row["source_row"])),
    )


def build_facility_out(row: pd.Series) -> FacilityOut:
    address = row["address"]
    lgu_id = row["lgu_id"]
    coordinates = hospital_coordinates(str(row["name"]), str(row["municipality"]))
    return FacilityOut(
        id=str(row["id"]),
        name=str(row["name"]),
        classification=str(row["classification"]),
        facility_type="public_hospital",
        ownership_level=str(row["ownership_level"]),
        is_24_7=bool(row["is_24_7"]),
        lgu_id=str(lgu_id) if pd.notna(lgu_id) else None,
        municipality=str(row["municipality"]),
        address=str(address) if pd.notna(address) else None,
        coordinates=coordinates,
        mappable=coordinates is not None,
        coordinate_source=REFERENCE_SOURCE if coordinates is not None else None,
        source=SourceRef(sheet=str(row["source_sheet"]), row=int(row["source_row"])),
    )


def _lgu_reference(row: pd.Series) -> LguReference:
    return LguReference(
        id=str(row["id"]),
        name=str(row["name"]),
        population=int(row["population"]),
    )


def _classification_counts(series: pd.Series) -> list[ClassificationCount]:
    counts = series.fillna("Unspecified").value_counts()
    return [
        ClassificationCount(label=str(label), count=int(count))
        for label, count in counts.items()
    ]


def province_summary(dataset, metrics: pd.DataFrame) -> ProvinceSummary:
    facility_count = int(len(dataset.facilities))
    linked_count = (
        int(dataset.facilities["lgu_id"].notna().sum()) if not dataset.facilities.empty else 0
    )
    total_population = int(dataset.total_population)
    if metrics.empty:
        return ProvinceSummary(
            total_population=total_population,
            lgu_count=0,
            lgu_with_public_hospital=0,
            public_hospital_count=facility_count,
            linked_public_hospital_count=linked_count,
            population_per_public_hospital=None,
            public_hospitals_per_10k=0.0,
            average_lgu_population=0.0,
            median_lgu_population=0.0,
            largest_lgu=None,
            smallest_lgu=None,
            classification_mix=[],
            ownership_mix=[],
        )

    largest = metrics.sort_values("population", ascending=False).iloc[0]
    smallest = metrics.sort_values("population", ascending=True).iloc[0]
    ownership_labels = {
        "national_government": "National government",
        "provincial_government": "Provincial government",
        "city_government": "City government",
        "municipal_government": "Municipal government",
        "other_public": "Other public",
    }
    ownership_counts = (
        dataset.facilities["ownership_level"]
        .map(lambda value: ownership_labels.get(value, str(value)))
        .value_counts()
    )
    return ProvinceSummary(
        total_population=total_population,
        lgu_count=int(len(metrics)),
        lgu_with_public_hospital=int((metrics["public_hospital_count"] > 0).sum()),
        public_hospital_count=facility_count,
        linked_public_hospital_count=linked_count,
        population_per_public_hospital=(
            _py_float(total_population / facility_count) if facility_count else None
        ),
        public_hospitals_per_10k=(
            _py_float(facility_count / total_population * 10_000, 4)
            if total_population
            else 0.0
        ),
        average_lgu_population=_py_float(metrics["population"].mean()),
        median_lgu_population=_py_float(metrics["population"].median()),
        largest_lgu=_lgu_reference(largest),
        smallest_lgu=_lgu_reference(smallest),
        classification_mix=_classification_counts(dataset.facilities["classification"])
        if not dataset.facilities.empty
        else [],
        ownership_mix=[
            ClassificationCount(label=str(label), count=int(count))
            for label, count in ownership_counts.items()
        ],
    )


def gap_summary(metrics: pd.DataFrame, benchmark: BenchmarkInfo) -> GapSummary:
    if metrics.empty:
        return GapSummary(
            benchmark=benchmark,
            lgu_below_benchmark=0,
            lgu_meeting_benchmark=0,
            lgu_without_public_hospital=0,
            total_required_facilities=0,
            total_facility_gap=0,
            total_additional_residents_above_benchmark=0,
            highest_gap_lgu=None,
        )
    ordered = metrics.sort_values(
        ["facility_gap", "population_per_public_hospital"],
        ascending=False,
        na_position="last",
    )
    highest = ordered.iloc[0] if int(ordered.iloc[0]["facility_gap"]) > 0 else None
    return GapSummary(
        benchmark=benchmark,
        lgu_below_benchmark=int((metrics["coverage_status"] == "below_benchmark").sum()),
        lgu_meeting_benchmark=int((metrics["coverage_status"] == "meets_benchmark").sum()),
        lgu_without_public_hospital=int(
            (metrics["coverage_status"] == "no_public_hospital").sum()
        ),
        total_required_facilities=int(metrics["required_facilities"].sum()),
        total_facility_gap=int(metrics["facility_gap"].sum()),
        total_additional_residents_above_benchmark=int(
            metrics["additional_residents_above_benchmark"].sum()
        ),
        highest_gap_lgu=str(highest["name"]) if highest is not None else None,
    )


def population_analysis(metrics: pd.DataFrame) -> PopulationAnalysis:
    if metrics.empty:
        return PopulationAnalysis(
            total_population=0,
            lgu_count=0,
            average_lgu_population=0.0,
            median_lgu_population=0.0,
            largest_lgu=None,
            smallest_lgu=None,
            top_3_population_share_pct=0.0,
            rows=[],
        )
    ordered = metrics.sort_values("population", ascending=False)
    top_3_share = float(ordered.head(3)["population_share_pct"].sum())
    return PopulationAnalysis(
        total_population=int(metrics["population"].sum()),
        lgu_count=int(len(metrics)),
        average_lgu_population=_py_float(metrics["population"].mean()),
        median_lgu_population=_py_float(metrics["population"].median()),
        largest_lgu=_lgu_reference(ordered.iloc[0]),
        smallest_lgu=_lgu_reference(ordered.iloc[-1]),
        top_3_population_share_pct=_py_float(top_3_share),
        rows=[
            PopulationRow(
                lgu_id=str(row["id"]),
                name=str(row["name"]),
                type=str(row["type"]),
                population=int(row["population"]),
                population_share_pct=_py_float(row["population_share_pct"]),
                source=SourceRef(
                    sheet=str(row["source_sheet"]), row=int(row["source_row"])
                ),
            )
            for _, row in ordered.iterrows()
        ],
    )


def gap_analysis(metrics: pd.DataFrame, benchmark: BenchmarkInfo) -> GapAnalysis:
    ordered = metrics.sort_values(
        ["facility_gap", "gap_ratio_pct", "population_per_public_hospital"],
        ascending=False,
        na_position="last",
    )
    rows = [
        GapRow(
            lgu_id=str(row["id"]),
            name=str(row["name"]),
            type=str(row["type"]),
            population=int(row["population"]),
            public_hospital_count=int(row["public_hospital_count"]),
            population_per_public_hospital=_round(row["population_per_public_hospital"]),
            public_hospitals_per_10k=_py_float(row["public_hospitals_per_10k"], 4),
            required_facilities=int(row["required_facilities"]),
            facility_gap=int(row["facility_gap"]),
            gap_ratio_pct=_py_float(row["gap_ratio_pct"]),
            additional_residents_above_benchmark=int(
                row["additional_residents_above_benchmark"]
            ),
            coverage_status=str(row["coverage_status"]),
            source=SourceRef(
                sheet=str(row["source_sheet"]), row=int(row["source_row"])
            ),
        )
        for _, row in ordered.iterrows()
    ]
    methodology = [
        "Required public hospitals = ceiling(population ÷ configured residents-per-hospital benchmark).",
        "Facility gap = max(required public hospitals − existing public hospitals, 0).",
        "Gap ratio = facility gap ÷ required public hospitals.",
        "Additional residents above benchmark = max(population − existing hospitals × benchmark, 0).",
        "Only public hospitals in the workbook are counted; RHUs, health centers, private hospitals, and other facilities are excluded.",
        "The benchmark is a planning assumption, not a DOH standard, and can be changed per request.",
    ]
    return GapAnalysis(
        benchmark=benchmark,
        summary=gap_summary(metrics, benchmark),
        rows=rows,
        methodology=methodology,
    )


def accessibility_analysis() -> AccessibilityAnalysis:
    return AccessibilityAnalysis(
        reason=(
            "Travel-time and distance-based accessibility cannot be calculated: hospital "
            "coordinates are available, but the dataset has no official boundary polygons, "
            "community population layer, or road network."
        ),
        missing_fields=[
            "official PSA/NAMRIA boundary polygons",
            "community or barangay latitude/longitude",
            "road network or travel-time matrix",
            "barangay-level population",
        ],
        required_inputs=[
            "A verified barangay boundary or population layer",
            "A road network or routing service with documented assumptions",
        ],
        data=[],
    )


def dashboard_response(dataset, settings: Settings) -> DashboardResponse:
    benchmark = benchmark_info(settings)
    metrics = lgu_metrics(dataset, benchmark.population_per_facility)
    priority_result = compute_priority(metrics, DEFAULT_WEIGHTS, DEFAULT_THRESHOLDS)
    priority_rows = priority_result["rows"]
    summary = PrioritySummary(
        weights=priority_result["weights"],
        thresholds=priority_result["thresholds"],
        counts=priority_counts(priority_rows),
        top_lgus=priority_rows[:3],
    )
    severity_counts = {"error": 0, "warning": 0, "info": 0}
    for issue in dataset.issues:
        severity_counts[issue.severity] += 1
    ordered_metrics = metrics.sort_values("population", ascending=False)
    return DashboardResponse(
        meta=response_meta(dataset, settings, benchmark=benchmark),
        province=province_summary(dataset, metrics),
        gap_summary=gap_summary(metrics, benchmark),
        priority_summary=summary,
        data_quality=DataQualityCounts(
            errors=severity_counts["error"],
            warnings=severity_counts["warning"],
            information=severity_counts["info"],
        ),
        rows=[build_lgu_out(row) for _, row in ordered_metrics.iterrows()],
    )


def population_response(dataset, settings: Settings) -> PopulationResponse:
    metrics = lgu_metrics(dataset, settings.default_population_per_facility_benchmark)
    return PopulationResponse(
        meta=response_meta(dataset, settings),
        analysis=population_analysis(metrics),
    )


def gap_response(dataset, settings: Settings, benchmark_value: int | None) -> GapResponse:
    benchmark = benchmark_info(settings, benchmark_value)
    metrics = lgu_metrics(dataset, benchmark.population_per_facility)
    return GapResponse(
        meta=response_meta(dataset, settings, benchmark=benchmark),
        analysis=gap_analysis(metrics, benchmark),
    )


def accessibility_response(dataset, settings: Settings) -> AccessibilityResponse:
    return AccessibilityResponse(
        meta=response_meta(dataset, settings),
        analysis=accessibility_analysis(),
    )
