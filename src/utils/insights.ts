import { coverageAssumptions } from '../data/mockPopulation'
import type { Community } from '../types/community'
import type { Facility } from '../types/facility'
import {
  getCapacityConcentration,
  getProvinceAccess,
  getTerrainCoverage,
  getUnderservedCommunities,
} from './analytics'
import { formatNumber, formatPct } from './format'
import { rankCommunities } from './scoring'

export type InsightSeverity = 'critical' | 'warning' | 'info' | 'positive'

export interface Insight {
  id: string
  severity: InsightSeverity
  category: string
  title: string
  description: string
  href: string
  linkLabel: string
}

export function generateInsights(
  communities: Community[],
  facilities: Facility[],
): Insight[] {
  const provinceAccess = getProvinceAccess(communities, facilities)
  const underserved = getUnderservedCommunities(communities, facilities)
  const noFacility = communities.filter(
    (community) => !facilities.some((facility) => facility.communityId === community.id),
  )
  const rankings = rankCommunities(communities, facilities)
  const top = rankings[0]
  const concentration = getCapacityConcentration(communities, facilities)[0]
  const terrain = getTerrainCoverage(communities, facilities)
  const lowland = terrain.find((entry) => entry.terrain === 'lowland')
  const upland = terrain.find((entry) => entry.terrain === 'upland')
  const insights: Insight[] = []

  if (noFacility.length > 0) {
    insights.push({
      id: 'no-facility',
      severity: 'critical',
      category: 'Access gap',
      title: `${noFacility.length} communities have no listed healthcare facility`,
      description: `${noFacility.map((community) => community.name).join(' and ')} account for ${formatNumber(noFacility.reduce((sum, community) => sum + community.population, 0))} residents with no nearby facility in the demonstration dataset.`,
      href: '/gap-analysis',
      linkLabel: 'Review gap analysis',
    })
  }

  if (top) {
    insights.push({
      id: 'top-priority',
      severity: top.classification === 'Critical' ? 'critical' : 'warning',
      category: 'Priority ranking',
      title: `${top.community.name} ranks highest for investment review`,
      description: `Score ${top.score.toFixed(1)} · ${top.classification}. Modeled coverage is ${formatPct(top.metrics.coveragePct)}, with ${top.facilityCount} listed facilit${top.facilityCount === 1 ? 'y' : 'ies'} for ${formatNumber(top.community.population)} residents.`,
      href: '/priority-ranking',
      linkLabel: 'Explain this ranking',
    })
  }

  insights.push({
    id: 'underserved-count',
    severity: underserved.length >= 8 ? 'warning' : 'info',
    category: 'Coverage',
    title: `${underserved.length} of ${communities.length} communities fall below ${coverageAssumptions.underservedThresholdPct}% coverage`,
    description: `Province-wide modeled coverage is ${formatPct(provinceAccess.coveragePct)}. ${formatNumber(provinceAccess.limitedPopulation)} residents have limited access and ${formatNumber(provinceAccess.withoutPopulation)} have no nearby facility.`,
    href: '/gap-analysis',
    linkLabel: 'Compare communities',
  })

  if (lowland && upland) {
    const difference = lowland.coveragePct - upland.coveragePct
    insights.push({
      id: 'terrain-disparity',
      severity: difference > 15 ? 'warning' : 'info',
      category: 'Equity signal',
      title: `Upland coverage trails lowland coverage by ${difference.toFixed(1)} points`,
      description: `Lowland communities average ${formatPct(lowland.coveragePct)} modeled coverage versus ${formatPct(upland.coveragePct)} in upland communities. Proximity alone is not treated as access in this model.`,
      href: '/healthcare-map',
      linkLabel: 'View geographic pattern',
    })
  }

  if (concentration) {
    insights.push({
      id: 'capacity-concentration',
      severity: 'info',
      category: 'Facility distribution',
      title: `${formatPct(concentration.share)} of modeled daily capacity sits in ${concentration.municipality}`,
      description: `${concentration.municipality} accounts for ${formatNumber(concentration.capacity)} daily service slots. Capacity concentration can leave surrounding municipalities dependent on referral travel.`,
      href: '/healthcare-map',
      linkLabel: 'Inspect facility map',
    })
  }

  return insights
}
