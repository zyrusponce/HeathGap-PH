export type Terrain = 'lowland' | 'upland' | 'coastal'

export interface Coordinates {
  lat: number
  lng: number
}

export interface Community {
  id: string
  name: string
  municipality: string
  district: string
  population: number
  households: number
  puroks: number
  terrain: Terrain
  /** Road distance to the provincial capitol, used as a demonstration isolation proxy. */
  distanceToCapitolKm: number
  /** Share of residents aged under 5 or 60+, plus low-income households. Demonstration estimate. */
  vulnerableShare: number
  coordinates: Coordinates
  /** Approximate demonstration boundary radius; not an official political boundary. */
  boundaryRadiusKm: number
}

export interface PopulationBreakdown {
  label: string
  value: number
  share: number
}

export interface AccessMetrics {
  population: number
  coveredPopulation: number
  limitedPopulation: number
  withoutPopulation: number
  coveragePct: number
  accessBand: 'served' | 'limited' | 'underserved'
}

export interface CommunityAggregate extends AccessMetrics {
  community: Community
  facilityCount: number
  capacityPerDay: number
  populationPerFacility: number | null
  capacityPerThousand: number
}
