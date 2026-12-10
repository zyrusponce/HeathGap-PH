import {
  CLASSIFICATION_THRESHOLDS,
  DEFAULT_WEIGHTS,
  rankingCriteria,
} from '../data/mockRankings'
import { coverageAssumptions } from '../data/mockPopulation'
import type { Community } from '../types/community'
import type {
  CommunityRanking,
  CriterionId,
  CriterionMeta,
  CriterionScore,
  PriorityClass,
  ScoreWeights,
} from '../types/ranking'
import type { Facility } from '../types/facility'
import { getCommunityAggregates } from './analytics'
import { clamp, formatNumber, formatPct } from './format'

const criterionById = new Map(rankingCriteria.map((criterion) => [criterion.id, criterion]))

function roundOne(value: number): number {
  return Math.round(value * 10) / 10
}

export function getNormalizedWeights(weights: ScoreWeights): Record<CriterionId, number> {
  const entries = rankingCriteria.map((criterion) => ({
    id: criterion.id,
    value: Math.max(0, weights[criterion.id]),
  }))
  const total = entries.reduce((sum, entry) => sum + entry.value, 0)

  if (total <= 0) {
    const equalShare = 100 / rankingCriteria.length
    return Object.fromEntries(
      rankingCriteria.map((criterion) => [criterion.id, equalShare]),
    ) as Record<CriterionId, number>
  }

  return Object.fromEntries(
    entries.map((entry) => [entry.id, (entry.value / total) * 100]),
  ) as Record<CriterionId, number>
}

export function getClassification(score: number): PriorityClass {
  return (
    CLASSIFICATION_THRESHOLDS.find((threshold) => score >= threshold.minimum)?.classification ??
    'Low'
  )
}

export function getCriterionMeta(id: CriterionId): CriterionMeta {
  const meta = criterionById.get(id)
  if (!meta) throw new Error(`Unknown scoring criterion: ${id}`)
  return meta
}

interface CriterionResult {
  score: number
  rawValue: number
  rawDisplay: string
  explanation: string
}

function scoreCriterion(
  id: CriterionId,
  aggregate: ReturnType<typeof getCommunityAggregates>[number],
): CriterionResult {
  switch (id) {
    case 'accessGap': {
      const coverage = aggregate.coveragePct
      return {
        score: clamp(100 - coverage),
        rawValue: coverage,
        rawDisplay: `${coverage.toFixed(1)}% covered`,
        explanation: `${formatPct(coverage)} of residents are covered by modeled facility capacity, leaving a ${formatPct(100 - coverage)} access gap.`,
      }
    }
    case 'facilityPressure': {
      const { populationPerFacility, facilityCount, community } = aggregate
      if (facilityCount === 0 || populationPerFacility === null) {
        return {
          score: 100,
          rawValue: community.population,
          rawDisplay: 'No facility listed',
          explanation: `No healthcare facility is currently listed in ${community.name}, producing the maximum facility-pressure score.`,
        }
      }
      const score =
        ((populationPerFacility - coverageAssumptions.facilityPressureFloor) /
          (coverageAssumptions.facilityPressureCeiling -
            coverageAssumptions.facilityPressureFloor)) *
        100
      return {
        score: clamp(score),
        rawValue: populationPerFacility,
        rawDisplay: `${formatNumber(populationPerFacility)} residents / facility`,
        explanation: `${formatNumber(facilityCount)} listed facilit${facilityCount === 1 ? 'y' : 'ies'} serve ${formatNumber(community.population)} residents — about ${formatNumber(populationPerFacility)} people per facility.`,
      }
    }
    case 'capacityDeficit': {
      const capacity = aggregate.capacityPerThousand
      const target = coverageAssumptions.targetDailyConsultsPerThousand
      const score = ((target - capacity) / target) * 100
      return {
        score: clamp(score),
        rawValue: capacity,
        rawDisplay: `${capacity.toFixed(2)} consults / 1,000 / day`,
        explanation: `${capacity.toFixed(2)} daily consults are available per 1,000 residents against a demonstration target of ${target.toFixed(1)}.`,
      }
    }
    case 'isolation': {
      const base = (aggregate.community.distanceToCapitolKm / coverageAssumptions.isolationReferenceKm) * 100
      const terrainAdjustment =
        aggregate.community.terrain === 'upland' ? 12 : aggregate.community.terrain === 'coastal' ? 6 : 0
      const score = clamp(base + terrainAdjustment)
      return {
        score,
        rawValue: aggregate.community.distanceToCapitolKm,
        rawDisplay: `${aggregate.community.distanceToCapitolKm} km · ${aggregate.community.terrain}`,
        explanation: `${aggregate.community.name} is ${aggregate.community.distanceToCapitolKm} km from the capitol by road, with a ${aggregate.community.terrain} terrain adjustment of +${terrainAdjustment} points.`,
      }
    }
    case 'vulnerability': {
      const share = aggregate.community.vulnerableShare
      const score = (share / coverageAssumptions.vulnerabilityReference) * 100
      return {
        score: clamp(score),
        rawValue: share,
        rawDisplay: `${formatPct(share * 100, 0)} vulnerable`,
        explanation: `An estimated ${formatPct(share * 100, 0)} of residents are children under 5, adults 60+, or in low-income households (demonstration estimate).`,
      }
    }
  }
}

export function rankCommunities(
  communities: Community[],
  facilities: Facility[],
  weights: ScoreWeights = DEFAULT_WEIGHTS,
): CommunityRanking[] {
  const normalizedWeights = getNormalizedWeights(weights)
  const aggregates = getCommunityAggregates(communities, facilities)

  const rankings = aggregates.map((aggregate) => {
    const criteria: CriterionScore[] = rankingCriteria.map((meta) => {
      const result = scoreCriterion(meta.id, aggregate)
      const score = roundOne(result.score)
      const normalizedWeight = normalizedWeights[meta.id]
      return {
        id: meta.id,
        label: meta.label,
        shortLabel: meta.shortLabel,
        score,
        weight: Math.max(0, weights[meta.id]),
        normalizedWeight,
        contribution: roundOne((score * normalizedWeight) / 100),
        rawValue: result.rawValue,
        rawDisplay: result.rawDisplay,
        explanation: result.explanation,
      }
    })

    const score = roundOne(
      criteria.reduce((total, criterion) => total + criterion.contribution, 0),
    )

    return {
      rank: 0,
      community: aggregate.community,
      metrics: aggregate,
      facilityCount: aggregate.facilityCount,
      capacityPerDay: aggregate.capacityPerDay,
      populationPerFacility: aggregate.populationPerFacility,
      capacityPerThousand: aggregate.capacityPerThousand,
      criteria,
      score,
      classification: getClassification(score),
    }
  })

  return rankings
    .sort((a, b) => b.score - a.score || b.community.population - a.community.population)
    .map((ranking, index) => ({ ...ranking, rank: index + 1 }))
}

export function getClassificationCounts(
  rankings: CommunityRanking[],
): Record<PriorityClass, number> {
  return rankings.reduce(
    (counts, ranking) => {
      counts[ranking.classification] += 1
      return counts
    },
    { Critical: 0, High: 0, Moderate: 0, Low: 0 },
  )
}

export function getDefaultRankMap(
  communities: Community[],
  facilities: Facility[],
): Map<string, number> {
  return new Map(
    rankCommunities(communities, facilities, DEFAULT_WEIGHTS).map((ranking) => [
      ranking.community.id,
      ranking.rank,
    ]),
  )
}
