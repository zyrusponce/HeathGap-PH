export interface BackendCapability {
  available: boolean
  reason: string | null
}

export interface BackendDatasetSummary {
  file_name: string
  sha256: string
  size_bytes: number
  modified_at: string
  loaded_at: string
  worksheets: string[]
  source_title: string | null
  source_note: string | null
  lgu_count: number
  public_hospital_count: number
  total_population: number
  geographic_level: 'city_municipality'
  coverage_note: string
}

export interface BackendBenchmark {
  population_per_facility: number
  source: 'configured_assumption' | 'user_supplied'
  note: string
}

export interface BackendMeta {
  dataset: BackendDatasetSummary
  capabilities: Record<string, BackendCapability>
  limitations: string[]
  benchmark: BackendBenchmark | null
  generated_at: string
}

export interface SourceRef {
  sheet: string
  row: number
}

export interface LguOut {
  id: string
  name: string
  short_name: string
  type: 'city' | 'municipality'
  province: string
  population: number
  public_hospital_count: number
  population_per_public_hospital: number | null
  public_hospitals_per_10k: number
  population_share_pct: number
  source: SourceRef
}

export interface CommunitiesResponse {
  meta: BackendMeta
  total: number
  geographic_level_note: string
  rows: LguOut[]
}

export interface FacilityOut {
  id: string
  name: string
  classification: string
  facility_type: 'public_hospital'
  ownership_level: string
  is_24_7: boolean
  lgu_id: string | null
  municipality: string
  address: string | null
  /** [latitude, longitude] in WGS84, joined from the supplemental spatial dataset. */
  coordinates: [number, number] | null
  mappable: boolean
  coordinate_source: string | null
  source: SourceRef
}

export interface FacilitiesResponse {
  meta: BackendMeta
  total: number
  facility_type_note: string
  rows: FacilityOut[]
}

export interface LguReference {
  id: string
  name: string
  population: number
}

export interface ClassificationCount {
  label: string
  count: number
}

export interface ProvinceSummary {
  total_population: number
  lgu_count: number
  lgu_with_public_hospital: number
  public_hospital_count: number
  linked_public_hospital_count: number
  population_per_public_hospital: number | null
  public_hospitals_per_10k: number
  average_lgu_population: number
  median_lgu_population: number
  largest_lgu: LguReference | null
  smallest_lgu: LguReference | null
  classification_mix: ClassificationCount[]
  ownership_mix: ClassificationCount[]
}

export interface GapSummary {
  benchmark: BackendBenchmark
  lgu_below_benchmark: number
  lgu_meeting_benchmark: number
  lgu_without_public_hospital: number
  total_required_facilities: number
  total_facility_gap: number
  total_additional_residents_above_benchmark: number
  highest_gap_lgu: string | null
}

export type BackendPriorityClass = 'Critical' | 'High' | 'Moderate' | 'Low'

export interface PriorityCounts {
  critical: number
  high: number
  moderate: number
  low: number
}

export interface PriorityCriterion {
  key: 'population_per_hospital' | 'facility_gap' | 'zero_facility' | string
  label: string
  weight: number
  raw_value: number
  unit: string
  normalized: number
  contribution: number
  explanation: string
}

export interface PriorityRow {
  rank: number
  lgu_id: string
  name: string
  type: 'city' | 'municipality'
  population: number
  public_hospital_count: number
  population_per_public_hospital: number | null
  zero_facility: boolean
  required_facilities: number
  facility_gap: number
  criteria: PriorityCriterion[]
  score: number
  classification: BackendPriorityClass
  explanations: string[]
}

export interface PrioritySummary {
  weights: Record<string, number>
  thresholds: Record<string, number>
  counts: PriorityCounts
  top_lgus: PriorityRow[]
}

export interface DataQualityCounts {
  errors: number
  warnings: number
  information: number
}

export interface DashboardResponse {
  meta: BackendMeta
  province: ProvinceSummary
  gap_summary: GapSummary
  priority_summary: PrioritySummary
  data_quality: DataQualityCounts
  rows: LguOut[]
}

export interface PopulationRow {
  lgu_id: string
  name: string
  type: 'city' | 'municipality'
  population: number
  population_share_pct: number
  source: SourceRef
}

export interface PopulationAnalysis {
  total_population: number
  lgu_count: number
  average_lgu_population: number
  median_lgu_population: number
  largest_lgu: LguReference | null
  smallest_lgu: LguReference | null
  top_3_population_share_pct: number
  rows: PopulationRow[]
}

export interface PopulationResponse {
  meta: BackendMeta
  analysis: PopulationAnalysis
}

export type CoverageStatus = 'no_public_hospital' | 'below_benchmark' | 'meets_benchmark'

export interface GapRow {
  lgu_id: string
  name: string
  type: 'city' | 'municipality'
  population: number
  public_hospital_count: number
  population_per_public_hospital: number | null
  public_hospitals_per_10k: number
  required_facilities: number
  facility_gap: number
  gap_ratio_pct: number
  additional_residents_above_benchmark: number
  coverage_status: CoverageStatus
  source: SourceRef
}

export interface GapAnalysisResponse {
  meta: BackendMeta
  analysis: {
    benchmark: BackendBenchmark
    summary: GapSummary
    rows: GapRow[]
    methodology: string[]
  }
}

export interface AccessibilityResponse {
  meta: BackendMeta
  analysis: {
    available: false
    reason: string
    missing_fields: string[]
    required_inputs: string[]
    data: unknown[]
  }
}

export interface PriorityMethodology {
  summary: string
  normalization: string
  formula: string
  thresholds: Record<string, number>
  caveats: string[]
}

export interface PriorityResponse {
  meta: BackendMeta
  benchmark: BackendBenchmark
  weights: Record<string, number>
  thresholds: Record<string, number>
  methodology: PriorityMethodology
  summary: PriorityCounts
  rows: PriorityRow[]
}

export type ScenarioIntervention =
  | 'add_facility'
  | 'remove_facility'
  | 'expand_facility'
  | 'add_personnel'
  | 'add_beds'

export interface ScenarioRequest {
  lgu_id: string
  intervention: ScenarioIntervention
  count?: number
  population_per_facility_benchmark?: number | null
}

export interface ScenarioMetrics {
  lgu_id: string
  name: string
  population: number
  public_hospital_count: number
  population_per_public_hospital: number | null
  public_hospitals_per_10k: number
  required_facilities: number
  facility_gap: number
  gap_ratio_pct: number
  priority_score: number
  priority_classification: BackendPriorityClass
  rank: number
}

export interface ScenarioDelta {
  public_hospital_count: number
  population_per_public_hospital: number | null
  public_hospitals_per_10k: number
  facility_gap: number
  gap_ratio_pct: number
  priority_score: number
  rank_change: number
}

export interface ScenarioProvinceImpact {
  public_hospital_count: number
  population_per_public_hospital: number | null
  public_hospitals_per_10k: number
  total_required_facilities: number
  total_facility_gap: number
}

export interface ScenarioResponse {
  meta: BackendMeta
  supported: boolean
  intervention: ScenarioIntervention
  applied_count: number
  reason: string | null
  missing_fields: string[]
  affected_lgu: LguReference
  baseline: ScenarioMetrics
  proposed: ScenarioMetrics | null
  delta: ScenarioDelta | null
  province: ScenarioProvinceImpact | null
  assumptions: string[]
  limitations: string[]
}

export interface BackendValidationSummary {
  errors: number
  warnings: number
  information: number
  missing_values: number
  duplicate_records: number
}

export interface BackendQualityIssue {
  severity: 'info' | 'warning' | 'error'
  code: string
  message: string
  sheet: string | null
  row: number | null
  field: string | null
  value: string | null
}

export interface ColumnProfile {
  name: string
  normalized_name: string
  mapped_to: string | null
  inferred_type: string
  non_null: number
  null_count: number
  unique_count: number
  sample_values: string[]
}

export interface SheetValidation {
  name: string
  role: string
  header_row: number
  title: string | null
  source_note: string | null
  total_sheet_rows: number
  data_rows: number
  blank_rows: number
  total_rows_skipped: number
  duplicate_row_count: number
  columns: ColumnProfile[]
}

export interface BackendValidationReport {
  meta: BackendMeta
  summary: BackendValidationSummary
  sheets: SheetValidation[]
  issues: BackendQualityIssue[]
  supported_indicators: string[]
  unsupported_indicators: string[]
}

export interface ReloadResponse {
  reloaded: boolean
  changed: boolean
  summary: BackendDatasetSummary
  loaded_at: string
}

export interface MapBoundaryProperties {
  name: string
  psgc_code: string
  centroid: [number, number]
  lgu_id: string | null
  population: number | null
  public_hospital_count: number | null
  geometry_type: 'bounding_box'
}

export interface MapBoundaryFeature {
  type: 'Feature'
  id?: string
  geometry: { type: 'Polygon'; coordinates: number[][][] }
  properties: MapBoundaryProperties
}

export interface MapBoundariesResponse {
  meta: BackendMeta
  available: boolean
  reason: string | null
  source: string | null
  geometry_type: 'bounding_box'
  missing_fields: string[]
  feature_collection: {
    type: 'FeatureCollection'
    features: MapBoundaryFeature[]
  }
}

export interface MapFacilityPoint {
  facility: FacilityOut
  coordinates: [number, number] | null
  mappable: boolean
  reason: string
}

export interface MapFacilitiesResponse {
  meta: BackendMeta
  available: boolean
  reason: string | null
  source: string | null
  total: number
  points: MapFacilityPoint[]
}

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined

export const API_BASE_URL = (configuredBaseUrl?.trim() || 'http://localhost:8000').replace(
  /\/+$/,
  '',
)

async function requestJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST'
    body?: unknown
    signal?: AbortSignal
  } = {},
): Promise<T> {
  const { method = 'GET', body, signal } = options
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  })
  if (!response.ok) {
    let detail = `Backend request failed (${response.status}).`
    try {
      const payload = (await response.json()) as { detail?: string }
      if (payload.detail) detail = payload.detail
    } catch {
      // Ignore JSON parsing errors for non-JSON error responses.
    }
    throw new Error(detail)
  }
  return (await response.json()) as T
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

export function fetchBackendSummary(signal?: AbortSignal): Promise<BackendMeta> {
  return requestJson<BackendMeta>('/api/data/summary', { signal })
}

export function fetchBackendValidation(signal?: AbortSignal): Promise<BackendValidationReport> {
  return requestJson<BackendValidationReport>('/api/data/validation-report', { signal })
}

export function reloadBackendWorkbook(signal?: AbortSignal): Promise<ReloadResponse> {
  return requestJson<ReloadResponse>('/api/data/reload', { method: 'POST', signal })
}

export function fetchDashboardOverview(signal?: AbortSignal): Promise<DashboardResponse> {
  return requestJson<DashboardResponse>('/api/dashboard/overview', { signal })
}

export function fetchCommunities(
  params: { search?: string; type?: 'city' | 'municipality' } = {},
  signal?: AbortSignal,
): Promise<CommunitiesResponse> {
  return requestJson<CommunitiesResponse>(
    `/api/communities${buildQuery(params)}`,
    { signal },
  )
}

export function fetchFacilities(
  params: {
    search?: string
    municipality?: string
    classification?: string
    ownership_level?: string
    is_24_7?: boolean
  } = {},
  signal?: AbortSignal,
): Promise<FacilitiesResponse> {
  return requestJson<FacilitiesResponse>(
    `/api/facilities${buildQuery(params)}`,
    { signal },
  )
}

export function fetchPopulationAnalysis(signal?: AbortSignal): Promise<PopulationResponse> {
  return requestJson<PopulationResponse>('/api/analysis/population', { signal })
}

export function fetchGapAnalysis(
  populationPerFacilityBenchmark?: number,
  signal?: AbortSignal,
): Promise<GapAnalysisResponse> {
  return requestJson<GapAnalysisResponse>(
    `/api/analysis/gaps${buildQuery({
      population_per_facility_benchmark: populationPerFacilityBenchmark,
    })}`,
    { signal },
  )
}

export function fetchAccessibilityAnalysis(signal?: AbortSignal): Promise<AccessibilityResponse> {
  return requestJson<AccessibilityResponse>('/api/analysis/accessibility', { signal })
}

export interface PriorityQueryParams {
  population_per_facility_benchmark?: number
  weight_population_per_hospital?: number
  weight_facility_gap?: number
  weight_zero_facility?: number
  critical_threshold?: number
  high_threshold?: number
  moderate_threshold?: number
}

export function fetchPriorityRankings(
  params: PriorityQueryParams = {},
  signal?: AbortSignal,
): Promise<PriorityResponse> {
  return requestJson<PriorityResponse>(
    `/api/priority/rankings${buildQuery({ ...params })}`,
    { signal },
  )
}

export function compareScenario(
  payload: ScenarioRequest,
  signal?: AbortSignal,
): Promise<ScenarioResponse> {
  return requestJson<ScenarioResponse>('/api/scenarios/compare', {
    method: 'POST',
    body: payload,
    signal,
  })
}

export function fetchMapBoundaries(signal?: AbortSignal): Promise<MapBoundariesResponse> {
  return requestJson<MapBoundariesResponse>('/api/map/boundaries', { signal })
}

export function fetchMapFacilities(signal?: AbortSignal): Promise<MapFacilitiesResponse> {
  return requestJson<MapFacilitiesResponse>('/api/map/facilities', { signal })
}

export function backendDocsUrl(): string {
  return `${API_BASE_URL}/docs`
}

export function formatOwnershipLabel(level: string): string {
  const map: Record<string, string> = {
    national_government: 'National government',
    provincial_government: 'Provincial government',
    city_government: 'City government',
    municipal_government: 'Municipal government',
    other_public: 'Other public',
  }
  return map[level] ?? level.replaceAll('_', ' ')
}

export function formatCoverageStatus(status: CoverageStatus): {
  label: string
  tone: 'danger' | 'warning' | 'success'
} {
  switch (status) {
    case 'no_public_hospital':
      return { label: 'No public hospital', tone: 'danger' }
    case 'below_benchmark':
      return { label: 'Below benchmark', tone: 'warning' }
    case 'meets_benchmark':
      return { label: 'Meets benchmark', tone: 'success' }
  }
}
