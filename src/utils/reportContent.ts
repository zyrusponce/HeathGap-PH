import { mockCommunities } from '../data/mockCommunities'
import {
  facilityTypeLabel,
  mockFacilities,
} from '../data/mockFacilities'
import { coverageAssumptions } from '../data/mockPopulation'
import type { Community } from '../types/community'
import type { Facility } from '../types/facility'
import type {
  ReportContent,
  ReportRequest,
  ReportTableRow,
  ReportType,
} from '../types/report'
import type { CommunityRanking } from '../types/ranking'
import {
  getFacilityTypeCounts,
  getMunicipalityAccess,
  getProvinceAccess,
} from './analytics'
import { formatDateNumeric, formatNumber, formatPct } from './format'
import { rankCommunities } from './scoring'
import { runScenario } from './scenario'

export const reportTypeOptions: {
  type: ReportType
  label: string
  description: string
}[] = [
  {
    type: 'gap',
    label: 'Healthcare Gap Assessment',
    description: 'Coverage, facility ratios and priority shortage signals.',
  },
  {
    type: 'facilities',
    label: 'Healthcare Facility Distribution',
    description: 'Facility mix, capacity concentration and communities without services.',
  },
  {
    type: 'rankings',
    label: 'Priority Community Rankings',
    description: 'Ranked communities with scores, criteria and classifications.',
  },
  {
    type: 'geographic',
    label: 'Geographic Accessibility',
    description: 'Municipal and terrain patterns in modeled coverage.',
  },
  {
    type: 'scenario',
    label: 'Scenario Comparison',
    description: 'A modeled facility intervention with baseline and proposed coverage.',
  },
]

const sources = [
  'Philippine Statistics Authority — community population estimates (synthetic demonstration snapshot, 12 Nov 2025)',
  'Department of Health — health facility registry extract (synthetic demonstration snapshot, 04 Jan 2026)',
  'Provincial Health Office — primary care capacity assumptions (demonstration input, 22 Dec 2025)',
  'Local government — administrative boundaries (schematic demonstration geography, not official)',
]

const baseLimitations = [
  'All population, facility, capacity and vulnerability values are synthetic demonstration data. They are not official statistics.',
  'Coverage is modeled from daily capacity and assumed service days; it is not measured utilization, staffing or patient demand.',
  'Geographic isolation uses road distance plus a terrain adjustment. It is not a travel-time estimate.',
  'Facility locations are approximate offsets inside fictional communities and are not verified locations.',
  'Priority weights are demonstration conventions and should be validated with stakeholders before real use.',
]

function resolveScope(
  request: ReportRequest,
  communities: Community[],
  facilities: Facility[],
): { label: string; communities: Community[]; facilities: Facility[] } {
  if (request.area === 'municipality') {
    const scoped = communities.filter(
      (community) => community.municipality === request.municipality,
    )
    if (scoped.length > 0) {
      return {
        label: `${request.municipality} municipality · ${scoped.length} communities`,
        communities: scoped,
        facilities: facilities.filter((facility) => facility.municipality === request.municipality),
      }
    }
  }

  if (request.area === 'community') {
    const community = communities.find((item) => item.id === request.communityId)
    if (community) {
      return {
        label: `${community.name}, ${community.municipality}`,
        communities: [community],
        facilities: facilities.filter((facility) => facility.communityId === community.id),
      }
    }
  }

  return {
    label: 'Lalawigan ng Silangan · all demonstration communities',
    communities,
    facilities,
  }
}

function rowsFromCommunities(
  communities: Community[],
  facilities: Facility[],
  rankings: CommunityRanking[],
  limit = 10,
): ReportTableRow[] {
  return communities
    .map((community) => {
      const communityFacilities = facilities.filter(
        (facility) => facility.communityId === community.id,
      )
      const ranking = rankings.find((item) => item.community.id === community.id)
      const row: ReportTableRow = {
        label: community.name,
        population: formatNumber(community.population),
        facilities: String(communityFacilities.length),
        coverage: formatPct(ranking?.metrics.coveragePct ?? 0),
        priority: ranking?.classification ?? '—',
      }
      return row
    })
    .sort((a, b) => Number.parseFloat(a.coverage) - Number.parseFloat(b.coverage))
    .slice(0, limit)
}

export function buildReportContent(request: ReportRequest): ReportContent {
  const scope = resolveScope(request, mockCommunities, mockFacilities)
  const access = getProvinceAccess(scope.communities, scope.facilities)
  const globalRankings = rankCommunities(mockCommunities, mockFacilities)
  const scopedRankings = globalRankings.filter((ranking) =>
    scope.communities.some((community) => community.id === ranking.community.id),
  )
  const topPriority = scopedRankings[0]
  const facilityCounts = getFacilityTypeCounts(scope.facilities)
  const municipalityAccess = getMunicipalityAccess(scope.communities, scope.facilities)
  const underserved = scopedRankings.filter(
    (ranking) => ranking.metrics.coveragePct < coverageAssumptions.underservedThresholdPct,
  )
  const noFacility = scope.communities.filter(
    (community) => !scope.facilities.some((facility) => facility.communityId === community.id),
  )
  const generatedAt = formatDateNumeric(new Date())
  const periodNote = `Reporting period: ${request.period}.`

  const baseKpis = [
    {
      label: 'Population in scope',
      value: formatNumber(access.population),
      note: `${scope.communities.length} demonstration communities`,
    },
    {
      label: 'Listed facilities',
      value: formatNumber(scope.facilities.length),
      note: `${facilityCounts.find((entry) => entry.type === 'hospital')?.count ?? 0} hospitals · ${facilityCounts.find((entry) => entry.type === 'rhu')?.count ?? 0} RHUs`,
    },
    {
      label: 'Modeled coverage',
      value: formatPct(access.coveragePct),
      note: `${formatNumber(access.coveredPopulation)} residents within modeled capacity`,
    },
    {
      label: 'Communities below threshold',
      value: String(underserved.length),
      note: `Below ${coverageAssumptions.underservedThresholdPct}% modeled coverage`,
    },
  ]

  const baseTable = rowsFromCommunities(
    scope.communities,
    scope.facilities,
    scopedRankings,
  )

  switch (request.type) {
    case 'facilities': {
      const chartData = facilityCounts.map((entry) => ({
        name: facilityTypeLabel[entry.type],
        value: entry.count,
      }))
      const municipalityRows: ReportTableRow[] = municipalityAccess.map((entry) => ({
        label: entry.municipality,
        population: formatNumber(entry.metrics.population),
        facilities: String(entry.facilities),
        coverage: formatPct(entry.metrics.coveragePct),
        priority: '—',
      }))
      const hospitalCount = facilityCounts.find((entry) => entry.type === 'hospital')?.count ?? 0
      const totalCapacity = scope.facilities.reduce(
        (sum, facility) => sum + facility.dailyCapacity,
        0,
      )
      return {
        title: 'Healthcare Facility Distribution',
        subtitle: 'Facility mix, capacity and coverage context',
        scopeLabel: scope.label,
        generatedAt,
        executiveSummary:
          `The selected scope contains ${formatNumber(scope.facilities.length)} listed demonstration facilities, including ${hospitalCount} hospitals, serving ${formatNumber(access.population)} residents. ` +
          `Modeled coverage is ${formatPct(access.coveragePct)}, and ${underserved.length} communities fall below the ${coverageAssumptions.underservedThresholdPct}% coverage threshold. ` +
          `${periodNote} Facility capacity totals ${formatNumber(totalCapacity)} daily service slots in the synthetic dataset.`,
        kpis: baseKpis,
        chart: {
          title: 'Facilities by type',
          data: chartData,
          unit: '',
        },
        tableTitle: 'Facilities and coverage by municipality',
        table: municipalityRows,
        findings: [
          `${hospitalCount} hospitals and ${facilityCounts.find((entry) => entry.type === 'rhu')?.count ?? 0} rural health units are listed in scope.`,
          `${facilityCounts.find((entry) => entry.type === 'bhs')?.count ?? 0} barangay health stations provide community-level service points.`,
          `${noFacility.length} communities have no listed facility in the demonstration dataset.`,
          municipalityAccess.length > 0
            ? `Modeled coverage ranges from ${formatPct(Math.min(...municipalityAccess.map((entry) => entry.metrics.coveragePct)))} to ${formatPct(Math.max(...municipalityAccess.map((entry) => entry.metrics.coveragePct)))} across municipalities.`
            : 'No municipality-level coverage can be calculated for this scope.',
        ],
        sources,
        limitations: baseLimitations,
        recommendations: [
          'Validate facility type, service package and coordinates against an authoritative DOH registry before operational use.',
          'Review capacity concentration and consider whether nearby underserved communities require additional service points.',
          'Use the Priority Ranking workspace to compare facility-distribution scenarios with population need.',
          'Schedule a capacity and staffing validation exercise with the Provincial Health Office.',
        ],
      }
    }

    case 'rankings': {
      const chartData = scopedRankings.slice(0, 8).map((ranking) => ({
        name: ranking.community.name,
        value: Number(ranking.score.toFixed(1)),
      }))
      const critical = scopedRankings.filter(
        (ranking) => ranking.classification === 'Critical',
      )
      return {
        title: 'Priority Community Rankings',
        subtitle: 'Explainable demonstration ranking under balanced weights',
        scopeLabel: scope.label,
        generatedAt,
        executiveSummary:
          `${topPriority ? `${topPriority.community.name} ranks highest in the selected scope with a demonstration score of ${topPriority.score.toFixed(1)} (${topPriority.classification}).` : 'No communities are available in the selected scope.'} ` +
          `${critical.length} communities are classified Critical and ${underserved.length} fall below ${coverageAssumptions.underservedThresholdPct}% modeled coverage. ` +
          `${periodNote} Rankings use the balanced default weights across access, facility availability, capacity, isolation and vulnerability.`,
        kpis: baseKpis.map((kpi) =>
          kpi.label === 'Communities below threshold'
            ? { ...kpi, label: 'Critical classifications', value: String(critical.length), note: 'Priority score at or above 65' }
            : kpi,
        ),
        chart: {
          title: 'Top priority scores',
          data: chartData,
          unit: ' pts',
        },
        tableTitle: 'Ranked communities in scope',
        table: rowsFromCommunityRankings(scopedRankings, 10),
        findings: [
          topPriority
            ? `${topPriority.community.name} leads the ranking at ${topPriority.score.toFixed(1)} points with ${topPriority.facilityCount} listed facilities.`
            : 'No ranking is available.',
          `${critical.length} communities are Critical, ${scopedRankings.filter((ranking) => ranking.classification === 'High').length} are High, ${scopedRankings.filter((ranking) => ranking.classification === 'Moderate').length} are Moderate and ${scopedRankings.filter((ranking) => ranking.classification === 'Low').length} are Low.`,
          `Access coverage is the largest weighted criterion at 30% under balanced weights; weights can be adjusted in the Priority Ranking workspace.`,
          `${noFacility.length} communities have no listed facility, which maximizes the facility-availability criterion.`,
        ],
        sources,
        limitations: baseLimitations,
        recommendations: [
          'Review the top Critical communities with local health officers before allocating resources.',
          'Stress-test the ranking under Access-first and Equity-focused weights to understand ranking sensitivity.',
          'Validate vulnerable-population estimates and facility capacity before using scores for budgeting.',
          'Pair every ranking decision with a scenario analysis and documented assumptions.',
        ],
      }
    }

    case 'geographic': {
      const chartData = municipalityAccess.map((entry) => ({
        name: entry.municipality,
        value: Number(entry.metrics.coveragePct.toFixed(1)),
      }))
      return {
        title: 'Geographic Accessibility',
        subtitle: 'Municipal and terrain patterns in modeled coverage',
        scopeLabel: scope.label,
        generatedAt,
        executiveSummary:
          `Modeled coverage across the selected scope is ${formatPct(access.coveragePct)}. ` +
          `The municipality-level comparison shows a range from ${formatPct(Math.min(...municipalityAccess.map((entry) => entry.metrics.coveragePct)))} to ${formatPct(Math.max(...municipalityAccess.map((entry) => entry.metrics.coveragePct)))}. ` +
          `${periodNote} Geographic isolation is represented by road distance plus terrain, not by measured travel time.`,
        kpis: baseKpis,
        chart: {
          title: 'Modeled coverage by municipality',
          data: chartData,
          unit: '%',
        },
        tableTitle: 'Municipal accessibility summary',
        table: municipalityAccess.map((entry) => ({
          label: entry.municipality,
          population: formatNumber(entry.metrics.population),
          facilities: String(entry.facilities),
          coverage: formatPct(entry.metrics.coveragePct),
          priority: '—',
        })),
        findings: [
          `Municipal coverage ranges from ${formatPct(Math.min(...municipalityAccess.map((entry) => entry.metrics.coveragePct)))} to ${formatPct(Math.max(...municipalityAccess.map((entry) => entry.metrics.coveragePct)))}.`,
          `${noFacility.length} communities have no listed facility, which contributes to the no-nearby-access population count.`,
          `${formatNumber(access.withoutPopulation)} residents are in communities counted as having no nearby facility.`,
          'Upland and coastal communities carry a terrain adjustment in the priority model, acknowledging that proximity alone is not access.',
        ],
        sources,
        limitations: baseLimitations,
        recommendations: [
          'Validate schematic boundaries and facility coordinates against official GIS data.',
          'Investigate transport routes and referral patterns in the lowest-coverage municipalities before selecting sites.',
          'Prioritize field validation in upland and coastal communities with capacity gaps.',
          'Use scenario planning to compare additional service points against expansion of existing facilities.',
        ],
      }
    }

    case 'scenario': {
      const scenarioCommunity =
        scope.communities.length === 1
          ? scope.communities[0]
          : topPriority?.community ?? scope.communities[0]
      const scenario = scenarioCommunity
        ? runScenario(scenarioCommunity, mockCommunities, mockFacilities, {
            communityId: scenarioCommunity.id,
            intervention: 'add',
            facilityType: 'rhu',
            dailyCapacity: 60,
          })
        : null
      const table = scenario
        ? [
            {
              label: 'Baseline',
              population: formatNumber(scenario.baseline.population),
              facilities: String(scenario.community.id ? mockFacilities.filter((facility) => facility.communityId === scenario.community.id).length : 0),
              coverage: formatPct(scenario.baseline.coveragePct),
              priority: scenario.classificationBaseline,
            },
            {
              label: 'Proposed (+1 RHU)',
              population: formatNumber(scenario.proposed.population),
              facilities: String(
                mockFacilities.filter((facility) => facility.communityId === scenario.community.id).length + 1,
              ),
              coverage: formatPct(scenario.proposed.coveragePct),
              priority: scenario.classificationProposed,
            },
          ]
        : []
      return {
        title: 'Scenario Comparison',
        subtitle: 'Hypothetical primary care capacity intervention',
        scopeLabel: scope.label,
        generatedAt,
        executiveSummary:
          scenario
            ? `This hypothetical scenario adds one rural health unit with 60 daily service slots in ${scenario.community.name}. ` +
              `Modeled coverage changes from ${formatPct(scenario.baseline.coveragePct)} to ${formatPct(scenario.proposed.coveragePct)}, a change of ${scenario.coverageDelta.toFixed(1)} percentage points. ` +
              `The demonstration priority score moves from ${scenario.scoreBaseline.toFixed(1)} to ${scenario.scoreProposed.toFixed(1)}. ${periodNote} No cost, staffing or implementation constraints are modeled.`
            : `No community is available for this scenario. ${periodNote}`,
        kpis: scenario
          ? [
              { label: 'Baseline coverage', value: formatPct(scenario.baseline.coveragePct), note: `${formatNumber(scenario.baseline.coveredPopulation)} residents covered` },
              { label: 'Proposed coverage', value: formatPct(scenario.proposed.coveragePct), note: `${scenario.coverageDelta >= 0 ? '+' : ''}${scenario.coverageDelta.toFixed(1)} percentage points` },
              { label: 'Residents newly covered', value: formatNumber(Math.max(0, scenario.coveredDelta)), note: 'Demonstration estimate' },
              { label: 'Priority score', value: scenario.scoreProposed.toFixed(1), note: `${scenario.scoreDelta <= 0 ? '−' : '+'}${Math.abs(scenario.scoreDelta).toFixed(1)} points versus baseline` },
            ]
          : baseKpis,
        chart: {
          title: 'Baseline versus proposed coverage',
          data: scenario
            ? [
                { name: 'Baseline', value: Number(scenario.baseline.coveragePct.toFixed(1)) },
                { name: 'Proposed', value: Number(scenario.proposed.coveragePct.toFixed(1)) },
              ]
            : [],
          unit: '%',
        },
        tableTitle: 'Scenario comparison',
        table,
        findings: scenario
          ? [
              `The hypothetical RHU adds 60 daily service slots in ${scenario.community.name}.`,
              `Modeled coverage changes by ${scenario.coverageDelta.toFixed(1)} percentage points.`,
              `The priority score changes by ${scenario.scoreDelta.toFixed(1)} points and rank moves from #${scenario.rankBaseline} to #${scenario.rankProposed}.`,
              'Results are sensitive to the 2.4 visits-per-person assumption and the facility-capacity input.',
            ]
          : ['No scenario could be generated for this scope.'],
        sources,
        limitations: [
          ...baseLimitations,
          'Cost, staffing, construction time, procurement and political feasibility are not modeled.',
          'Additional capacity is assumed to be fully available to the community and interchangeable with existing services.',
        ],
        recommendations: [
          'Validate the capacity assumption with facility administrators and health human-resource plans.',
          'Estimate capital and operating costs separately before treating the scenario as an investment option.',
          'Compare adding a facility against expanding an existing facility and mobile service alternatives.',
          'Repeat the comparison with validated population and facility data before any funding decision.',
        ],
      }
    }

    case 'gap':
    default: {
      const chartData = scopedRankings
        .slice()
        .sort((a, b) => a.metrics.coveragePct - b.metrics.coveragePct)
        .slice(0, 8)
        .map((ranking) => ({
          name: ranking.community.name,
          value: Number(ranking.metrics.coveragePct.toFixed(1)),
        }))
      return {
        title: 'Healthcare Gap Assessment',
        subtitle: 'Demand, supply and modeled primary care coverage',
        scopeLabel: scope.label,
        generatedAt,
        executiveSummary:
          `The selected scope covers ${formatNumber(access.population)} residents across ${scope.communities.length} demonstration communities and ${scope.facilities.length} listed facilities. ` +
          `Modeled coverage is ${formatPct(access.coveragePct)}, leaving ${formatNumber(access.limitedPopulation + access.withoutPopulation)} residents outside estimated service capacity. ` +
          `${underserved.length} communities fall below ${coverageAssumptions.underservedThresholdPct}% coverage and ${noFacility.length} have no listed facility. ${periodNote}`,
        kpis: baseKpis,
        chart: {
          title: 'Lowest modeled coverage communities',
          data: chartData,
          unit: '%',
        },
        tableTitle: 'Community gap summary (lowest coverage first)',
        table: baseTable,
        findings: [
          `${underserved.length} of ${scope.communities.length} communities are below the ${coverageAssumptions.underservedThresholdPct}% coverage threshold.`,
          `${noFacility.length} communities have no listed healthcare facility: ${noFacility.map((community) => community.name).join(', ') || 'none in this scope'}.`,
          topPriority
            ? `${topPriority.community.name} is the highest-priority community in scope with a score of ${topPriority.score.toFixed(1)} (${topPriority.classification}).`
            : 'No priority ranking is available.',
          `${formatNumber(access.withoutPopulation)} residents are counted as having no nearby access; ${formatNumber(access.limitedPopulation)} have limited access despite a listed facility.`,
        ],
        sources,
        limitations: baseLimitations,
        recommendations: [
          'Prioritize field validation in communities with no listed facility or coverage below 50%.',
          'Review facility capacity and staffing assumptions with the Provincial Health Office.',
          'Use scenario planning to compare a new facility against expanding nearby capacity.',
          'Replace synthetic population and facility inputs with validated PSA, DOH and LGU datasets before publication.',
        ],
      }
    }
  }
}

function rowsFromCommunityRankings(
  rankings: CommunityRanking[],
  limit: number,
): ReportTableRow[] {
  return rankings.slice(0, limit).map((ranking) => ({
    label: `${ranking.rank}. ${ranking.community.name}`,
    population: formatNumber(ranking.community.population),
    facilities: String(ranking.facilityCount),
    coverage: formatPct(ranking.metrics.coveragePct),
    priority: ranking.classification,
  }))
}

export const reportMeta = Object.fromEntries(
  reportTypeOptions.map((option) => [option.type, option]),
) as Record<ReportType, (typeof reportTypeOptions)[number]>
