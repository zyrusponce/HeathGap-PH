import type { AccessMetrics, Community } from './community'

export type CriterionId =
  | 'accessGap'
  | 'facilityPressure'
  | 'capacityDeficit'
  | 'isolation'
  | 'vulnerability'

export type PriorityClass = 'Critical' | 'High' | 'Moderate' | 'Low'

export type ScoreWeights = Record<CriterionId, number>

export interface CriterionMeta {
  id: CriterionId
  label: string
  shortLabel: string
  description: string
  whyItMatters: string
  rawLabel: string
  howCalculated: string
  defaultWeight: number
}

export interface CriterionScore {
  id: CriterionId
  label: string
  shortLabel: string
  score: number
  weight: number
  normalizedWeight: number
  contribution: number
  rawValue: number
  rawDisplay: string
  explanation: string
}

export interface CommunityRanking {
  rank: number
  community: Community
  metrics: AccessMetrics
  facilityCount: number
  capacityPerDay: number
  populationPerFacility: number | null
  capacityPerThousand: number
  criteria: CriterionScore[]
  score: number
  classification: PriorityClass
}

export interface WeightPreset {
  id: string
  label: string
  description: string
  weights: ScoreWeights
}
