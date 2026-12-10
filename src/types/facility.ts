import type { Coordinates } from './community'

export type FacilityType = 'hospital' | 'rhu' | 'bhs' | 'other'

export type FacilityStatus = 'Operational' | 'Limited service'

export interface Facility {
  id: string
  name: string
  type: FacilityType
  communityId: string
  municipality: string
  coordinates: Coordinates
  services: string[]
  /** Demonstration daily outpatient/service capacity, not an official figure. */
  dailyCapacity: number
  operatingDaysPerYear: number
  status: FacilityStatus
  notes: string
}

export interface FacilityTypeMeta {
  type: FacilityType
  label: string
  shortLabel: string
  pluralLabel: string
  color: string
  description: string
}

export interface FacilityTypeCount {
  type: FacilityType
  count: number
}
