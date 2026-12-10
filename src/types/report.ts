import type { PriorityClass } from './ranking'

export type ReportType =
  | 'gap'
  | 'facilities'
  | 'rankings'
  | 'geographic'
  | 'scenario'

export type ReportArea = 'province' | 'municipality' | 'community'

export type ReportPeriod = 'CY 2025' | 'H1 2026' | 'Q3 2026'

export interface ReportRequest {
  type: ReportType
  area: ReportArea
  municipality: string
  communityId: string
  period: ReportPeriod
}

export interface ReportTableRow {
  label: string
  population: string
  facilities: string
  coverage: string
  priority: PriorityClass | '—'
}

export interface ReportContent {
  title: string
  subtitle: string
  scopeLabel: string
  generatedAt: string
  executiveSummary: string
  kpis: { label: string; value: string; note: string }[]
  chart: { title: string; data: { name: string; value: number }[]; unit: string }
  tableTitle: string
  table: ReportTableRow[]
  findings: string[]
  sources: string[]
  limitations: string[]
  recommendations: string[]
}
