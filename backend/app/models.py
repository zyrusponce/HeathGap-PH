from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Shared metadata
# ---------------------------------------------------------------------------


class Capability(BaseModel):
    available: bool
    reason: str | None = None


class Capabilities(BaseModel):
    population: Capability
    public_hospital_directory: Capability
    facility_counts: Capability
    geographic_coordinates: Capability
    barangay_level: Capability
    facility_services: Capability
    facility_capacity: Capability
    beds: Capability
    workforce: Capability
    travel_time: Capability
    scenario_add_facility: Capability
    scenario_remove_facility: Capability
    scenario_expand_existing: Capability
    scenario_add_personnel: Capability
    scenario_add_beds: Capability


class DatasetSummary(BaseModel):
    file_name: str
    sha256: str
    size_bytes: int
    modified_at: datetime
    loaded_at: datetime
    worksheets: list[str]
    source_title: str | None = None
    source_note: str | None = None
    lgu_count: int
    public_hospital_count: int
    total_population: int
    geographic_level: Literal["city_municipality"] = "city_municipality"
    coverage_note: str


class BenchmarkInfo(BaseModel):
    population_per_facility: int
    source: Literal["configured_assumption", "user_supplied"] = "configured_assumption"
    note: str


class ResponseMeta(BaseModel):
    dataset: DatasetSummary
    capabilities: Capabilities
    limitations: list[str]
    benchmark: BenchmarkInfo | None = None
    generated_at: datetime


class SourceRef(BaseModel):
    sheet: str
    row: int


# ---------------------------------------------------------------------------
# Geographic units and facilities
# ---------------------------------------------------------------------------


class LguOut(BaseModel):
    id: str
    name: str
    short_name: str
    type: Literal["city", "municipality"]
    province: str
    population: int
    public_hospital_count: int
    population_per_public_hospital: float | None
    public_hospitals_per_10k: float
    population_share_pct: float
    source: SourceRef


class FacilitiesResponse(BaseModel):
    meta: ResponseMeta
    total: int
    facility_type_note: str
    rows: list["FacilityOut"]


class FacilityOut(BaseModel):
    id: str
    name: str
    classification: str
    facility_type: Literal["public_hospital"] = "public_hospital"
    ownership_level: str
    is_24_7: bool
    lgu_id: str | None
    municipality: str
    address: str | None
    coordinates: list[float] | None = None
    """[latitude, longitude] in WGS84, joined from the supplemental spatial dataset."""
    mappable: bool = False
    coordinate_source: str | None = None
    source: SourceRef


class CommunitiesResponse(BaseModel):
    meta: ResponseMeta
    total: int
    geographic_level_note: str
    rows: list[LguOut]


# ---------------------------------------------------------------------------
# Dashboard and analyses
# ---------------------------------------------------------------------------


class LguReference(BaseModel):
    id: str
    name: str
    population: int


class ClassificationCount(BaseModel):
    label: str
    count: int


class ProvinceSummary(BaseModel):
    total_population: int
    lgu_count: int
    lgu_with_public_hospital: int
    public_hospital_count: int
    linked_public_hospital_count: int
    population_per_public_hospital: float | None
    public_hospitals_per_10k: float
    average_lgu_population: float
    median_lgu_population: float
    largest_lgu: LguReference | None
    smallest_lgu: LguReference | None
    classification_mix: list[ClassificationCount]
    ownership_mix: list[ClassificationCount]


class GapSummary(BaseModel):
    benchmark: BenchmarkInfo
    lgu_below_benchmark: int
    lgu_meeting_benchmark: int
    lgu_without_public_hospital: int
    total_required_facilities: int
    total_facility_gap: int
    total_additional_residents_above_benchmark: int
    highest_gap_lgu: str | None


class PriorityCounts(BaseModel):
    critical: int
    high: int
    moderate: int
    low: int


class PrioritySummary(BaseModel):
    weights: dict[str, float]
    thresholds: dict[str, float]
    counts: PriorityCounts
    top_lgus: list["PriorityRow"]


class DataQualityCounts(BaseModel):
    errors: int
    warnings: int
    information: int


class DashboardResponse(BaseModel):
    meta: ResponseMeta
    province: ProvinceSummary
    gap_summary: GapSummary
    priority_summary: PrioritySummary
    data_quality: DataQualityCounts
    rows: list[LguOut]


class PopulationRow(BaseModel):
    lgu_id: str
    name: str
    type: Literal["city", "municipality"]
    population: int
    population_share_pct: float
    source: SourceRef


class PopulationAnalysis(BaseModel):
    total_population: int
    lgu_count: int
    average_lgu_population: float
    median_lgu_population: float
    largest_lgu: LguReference | None
    smallest_lgu: LguReference | None
    top_3_population_share_pct: float
    rows: list[PopulationRow]


class PopulationResponse(BaseModel):
    meta: ResponseMeta
    analysis: PopulationAnalysis


class GapRow(BaseModel):
    lgu_id: str
    name: str
    type: Literal["city", "municipality"]
    population: int
    public_hospital_count: int
    population_per_public_hospital: float | None
    public_hospitals_per_10k: float
    required_facilities: int
    facility_gap: int
    gap_ratio_pct: float
    additional_residents_above_benchmark: int
    coverage_status: Literal["no_public_hospital", "below_benchmark", "meets_benchmark"]
    source: SourceRef


class GapAnalysis(BaseModel):
    benchmark: BenchmarkInfo
    summary: GapSummary
    rows: list[GapRow]
    methodology: list[str]


class GapResponse(BaseModel):
    meta: ResponseMeta
    analysis: GapAnalysis


class AccessibilityAnalysis(BaseModel):
    available: Literal[False] = False
    reason: str
    missing_fields: list[str]
    required_inputs: list[str]
    data: list[Any] = Field(default_factory=list)


class AccessibilityResponse(BaseModel):
    meta: ResponseMeta
    analysis: AccessibilityAnalysis


# ---------------------------------------------------------------------------
# Priority ranking
# ---------------------------------------------------------------------------


class PriorityCriterion(BaseModel):
    key: str
    label: str
    weight: float
    raw_value: float
    unit: str
    normalized: float
    contribution: float
    explanation: str


class PriorityRow(BaseModel):
    rank: int
    lgu_id: str
    name: str
    type: Literal["city", "municipality"]
    population: int
    public_hospital_count: int
    population_per_public_hospital: float | None
    zero_facility: bool = False
    required_facilities: int
    facility_gap: int
    criteria: list[PriorityCriterion]
    score: float
    classification: Literal["Critical", "High", "Moderate", "Low"]
    explanations: list[str]


class PriorityMethodology(BaseModel):
    summary: str
    normalization: str
    formula: str
    thresholds: dict[str, float]
    caveats: list[str]


class PriorityResponse(BaseModel):
    meta: ResponseMeta
    benchmark: BenchmarkInfo
    weights: dict[str, float]
    thresholds: dict[str, float]
    methodology: PriorityMethodology
    summary: PriorityCounts
    rows: list[PriorityRow]


# ---------------------------------------------------------------------------
# Scenario planning
# ---------------------------------------------------------------------------


Intervention = Literal[
    "add_facility",
    "remove_facility",
    "expand_facility",
    "add_personnel",
    "add_beds",
]


class ScenarioRequest(BaseModel):
    lgu_id: str = Field(min_length=1)
    intervention: Intervention
    count: int = Field(default=1, ge=1, le=50)
    population_per_facility_benchmark: int | None = Field(default=None, ge=1_000, le=10_000_000)


class ScenarioMetrics(BaseModel):
    lgu_id: str
    name: str
    population: int
    public_hospital_count: int
    population_per_public_hospital: float | None
    public_hospitals_per_10k: float
    required_facilities: int
    facility_gap: int
    gap_ratio_pct: float
    priority_score: float
    priority_classification: Literal["Critical", "High", "Moderate", "Low"]
    rank: int


class ScenarioDelta(BaseModel):
    public_hospital_count: float
    population_per_public_hospital: float | None
    public_hospitals_per_10k: float
    facility_gap: float
    gap_ratio_pct: float
    priority_score: float
    rank_change: int


class ScenarioProvinceImpact(BaseModel):
    public_hospital_count: int
    population_per_public_hospital: float | None
    public_hospitals_per_10k: float
    total_required_facilities: int
    total_facility_gap: int


class ScenarioResponse(BaseModel):
    meta: ResponseMeta
    supported: bool
    intervention: Intervention
    applied_count: int
    reason: str | None = None
    missing_fields: list[str] = Field(default_factory=list)
    affected_lgu: LguReference
    baseline: ScenarioMetrics
    proposed: ScenarioMetrics | None = None
    delta: ScenarioDelta | None = None
    province: ScenarioProvinceImpact | None = None
    assumptions: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Data assessment and validation
# ---------------------------------------------------------------------------


class QualityIssueOut(BaseModel):
    severity: Literal["info", "warning", "error"]
    code: str
    message: str
    sheet: str | None = None
    row: int | None = None
    field: str | None = None
    value: str | None = None


class ColumnProfile(BaseModel):
    name: str
    normalized_name: str
    mapped_to: str | None
    inferred_type: str
    non_null: int
    null_count: int
    unique_count: int
    sample_values: list[str]


class SheetValidation(BaseModel):
    name: str
    role: str
    header_row: int
    title: str | None = None
    source_note: str | None = None
    total_sheet_rows: int
    data_rows: int
    blank_rows: int
    total_rows_skipped: int
    duplicate_row_count: int
    columns: list[ColumnProfile]


class DataQualitySummary(BaseModel):
    errors: int
    warnings: int
    information: int
    missing_values: int
    duplicate_records: int


class ValidationResponse(BaseModel):
    meta: ResponseMeta
    summary: DataQualitySummary
    sheets: list[SheetValidation]
    issues: list[QualityIssueOut]
    supported_indicators: list[str]
    unsupported_indicators: list[str]


class ReloadResponse(BaseModel):
    reloaded: bool
    changed: bool
    summary: DatasetSummary
    loaded_at: datetime


# ---------------------------------------------------------------------------
# Map endpoints
# ---------------------------------------------------------------------------


class MapFeatureCollection(BaseModel):
    type: Literal["FeatureCollection"] = "FeatureCollection"
    features: list[Any] = Field(default_factory=list)


class MapBoundariesResponse(BaseModel):
    meta: ResponseMeta
    available: bool
    reason: str | None = None
    source: str | None = None
    geometry_type: Literal["bounding_box"] = "bounding_box"
    missing_fields: list[str] = Field(default_factory=list)
    feature_collection: MapFeatureCollection


class MapFacilityPoint(BaseModel):
    facility: FacilityOut
    coordinates: list[float] | None = None
    mappable: bool = False
    reason: str


class MapFacilitiesResponse(BaseModel):
    meta: ResponseMeta
    available: bool
    reason: str | None = None
    source: str | None = None
    total: int
    points: list[MapFacilityPoint]


FacilitiesResponse.model_rebuild()
PrioritySummary.model_rebuild()
