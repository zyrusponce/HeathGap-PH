import type { AccessMetrics, Community } from './community'
import type { FacilityType } from './facility'
import type { PriorityClass } from './ranking'

export type InterventionType = 'add' | 'expand'

export interface ScenarioInput {
  communityId: string
  intervention: InterventionType
  facilityType: FacilityType
  existingFacilityId?: string
  dailyCapacity: number
}

export interface ScenarioResult {
  community: Community
  input: ScenarioInput
  baseline: AccessMetrics
  proposed: AccessMetrics
  baselineCapacity: number
  proposedCapacity: number
  capacityDelta: number
  facilityDelta: number
  coverageDelta: number
  coveredDelta: number
  scoreBaseline: number
  scoreProposed: number
  scoreDelta: number
  rankBaseline: number
  rankProposed: number
  rankDelta: number
  classificationBaseline: PriorityClass
  classificationProposed: PriorityClass
  summary: string[]
}
