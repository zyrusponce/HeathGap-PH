import { coverageAssumptions } from '../data/mockPopulation'
import type {
  AccessMetrics,
  Community,
  CommunityAggregate,
  Terrain,
} from '../types/community'
import type { Facility, FacilityType, FacilityTypeCount } from '../types/facility'
import { percentageOf } from './format'

export function getCommunityById(
  communityId: string,
  communities: Community[],
): Community | undefined {
  return communities.find((community) => community.id === communityId)
}

export function getFacilitiesForCommunity(
  communityId: string,
  facilities: Facility[],
): Facility[] {
  return facilities.filter((facility) => facility.communityId === communityId)
}

/**
 * Estimates population covered by modeled facility capacity. Uncovered residents
 * are split into "limited access" (a facility exists in the community) and
 * "no nearby access" (no listed facility of the selected types).
 */
export function computeAccessMetrics(
  community: Community,
  facilities: Facility[],
): AccessMetrics {
  const communityFacilities = getFacilitiesForCommunity(community.id, facilities)

  if (communityFacilities.length === 0) {
    return {
      population: community.population,
      coveredPopulation: 0,
      limitedPopulation: 0,
      withoutPopulation: community.population,
      coveragePct: 0,
      accessBand: 'underserved',
    }
  }

  const annualCapacity = communityFacilities.reduce(
    (total, facility) => total + facility.dailyCapacity * facility.operatingDaysPerYear,
    0,
  )
  const coveredPopulation = Math.min(
    community.population,
    annualCapacity / coverageAssumptions.visitsPerPersonPerYear,
  )
  const uncoveredPopulation = Math.max(0, community.population - coveredPopulation)
  const coveragePct = percentageOf(coveredPopulation, community.population)

  return {
    population: community.population,
    coveredPopulation,
    limitedPopulation: uncoveredPopulation,
    withoutPopulation: 0,
    coveragePct,
    accessBand:
      coveragePct >= 80 ? 'served' : coveragePct >= coverageAssumptions.underservedThresholdPct ? 'limited' : 'underserved',
  }
}

export function getCommunityAggregates(
  communities: Community[],
  facilities: Facility[],
): CommunityAggregate[] {
  return communities.map((community) => {
    const communityFacilities = getFacilitiesForCommunity(community.id, facilities)
    const capacityPerDay = communityFacilities.reduce(
      (total, facility) => total + facility.dailyCapacity,
      0,
    )
    const metrics = computeAccessMetrics(community, facilities)

    return {
      ...metrics,
      community,
      facilityCount: communityFacilities.length,
      capacityPerDay,
      populationPerFacility:
        communityFacilities.length > 0
          ? community.population / communityFacilities.length
          : null,
      capacityPerThousand: (capacityPerDay / community.population) * 1000,
    }
  })
}

export function getProvinceAccess(
  communities: Community[],
  facilities: Facility[],
): AccessMetrics {
  const totals = communities.reduce(
    (accumulator, community) => {
      const metrics = computeAccessMetrics(community, facilities)
      return {
        population: accumulator.population + metrics.population,
        coveredPopulation: accumulator.coveredPopulation + metrics.coveredPopulation,
        limitedPopulation: accumulator.limitedPopulation + metrics.limitedPopulation,
        withoutPopulation: accumulator.withoutPopulation + metrics.withoutPopulation,
      }
    },
    { population: 0, coveredPopulation: 0, limitedPopulation: 0, withoutPopulation: 0 },
  )

  const coveragePct = percentageOf(totals.coveredPopulation, totals.population)

  return {
    ...totals,
    coveragePct,
    accessBand:
      coveragePct >= 80 ? 'served' : coveragePct >= coverageAssumptions.underservedThresholdPct ? 'limited' : 'underserved',
  }
}

export function getFacilityTypeCounts(facilities: Facility[]): FacilityTypeCount[] {
  const types: FacilityType[] = ['hospital', 'rhu', 'bhs', 'other']
  return types.map((type) => ({
    type,
    count: facilities.filter((facility) => facility.type === type).length,
  }))
}

export function getFacilityTypeCount(
  facilities: Facility[],
  type: FacilityType,
): number {
  return facilities.filter((facility) => facility.type === type).length
}

export function getMunicipalityAccess(
  communities: Community[],
  facilities: Facility[],
): { municipality: string; metrics: AccessMetrics; communities: number; facilities: number }[] {
  const municipalities = Array.from(new Set(communities.map((community) => community.municipality)))

  return municipalities
    .map((municipality) => {
      const inMunicipality = communities.filter(
        (community) => community.municipality === municipality,
      )
      const metrics = getProvinceAccess(inMunicipality, facilities)
      return {
        municipality,
        metrics,
        communities: inMunicipality.length,
        facilities: facilities.filter((facility) => facility.municipality === municipality).length,
      }
    })
    .sort((a, b) => b.metrics.population - a.metrics.population)
}

export function getTerrainCoverage(
  communities: Community[],
  facilities: Facility[],
): { terrain: Terrain; label: string; coveragePct: number; population: number }[] {
  const terrainLabels: Record<Terrain, string> = {
    lowland: 'Lowland',
    upland: 'Upland',
    coastal: 'Coastal',
  }

  return (['lowland', 'upland', 'coastal'] as Terrain[]).map((terrain) => {
    const subset = communities.filter((community) => community.terrain === terrain)
    const metrics = getProvinceAccess(subset, facilities)
    return {
      terrain,
      label: terrainLabels[terrain],
      coveragePct: metrics.coveragePct,
      population: metrics.population,
    }
  })
}

export function getUnderservedCommunities(
  communities: Community[],
  facilities: Facility[],
): CommunityAggregate[] {
  return getCommunityAggregates(communities, facilities)
    .filter(
      (aggregate) =>
        aggregate.coveragePct < coverageAssumptions.underservedThresholdPct,
    )
    .sort((a, b) => a.coveragePct - b.coveragePct)
}

export function getCapacityConcentration(
  communities: Community[],
  facilities: Facility[],
): { municipality: string; share: number; capacity: number }[] {
  const totalCapacity = facilities.reduce(
    (total, facility) => total + facility.dailyCapacity,
    0,
  )
  const municipalities = Array.from(new Set(communities.map((community) => community.municipality)))

  return municipalities
    .map((municipality) => {
      const capacity = facilities
        .filter((facility) => facility.municipality === municipality)
        .reduce((total, facility) => total + facility.dailyCapacity, 0)
      return {
        municipality,
        capacity,
        share: percentageOf(capacity, totalCapacity),
      }
    })
    .sort((a, b) => b.capacity - a.capacity)
}
