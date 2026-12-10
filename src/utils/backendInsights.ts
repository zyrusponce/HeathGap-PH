import type { DashboardResponse } from '../services/healthgapApi'
import { formatNumber } from './format'
import type { Insight } from './insights'

/**
 * Derives traceable decision-support insights directly from the FastAPI
 * dashboard response without inventing unavailable indicators.
 */
export function buildBackendInsights(dashboard: DashboardResponse): Insight[] {
  const { province, gap_summary, priority_summary, data_quality, meta } = dashboard
  const insights: Insight[] = []
  const topLgu = priority_summary.top_lgus[0]

  if (topLgu) {
    insights.push({
      id: `priority-${topLgu.lgu_id}`,
      severity: topLgu.classification === 'Critical' ? 'critical' : 'warning',
      category: 'Priority ranking',
      title: `${topLgu.name} ranks #1 (${topLgu.score.toFixed(1)}/100 · ${topLgu.classification})`,
      description: `${formatNumber(topLgu.population)} residents served by ${topLgu.public_hospital_count} listed public hospital(s); estimated gap of ${topLgu.facility_gap} hospital(s) at the ${formatNumber(gap_summary.benchmark.population_per_facility)} benchmark.`,
      href: `/priority-ranking?lgu=${topLgu.lgu_id}`,
      linkLabel: 'Inspect score breakdown',
    })
  }

  if (gap_summary.lgu_below_benchmark > 0) {
    insights.push({
      id: 'benchmark-gap',
      severity: 'warning',
      category: 'Benchmark gap',
      title: `${gap_summary.lgu_below_benchmark} of ${province.lgu_count} LGUs fall below the planning benchmark`,
      description: `Total estimated deficit of ${formatNumber(gap_summary.total_facility_gap)} public hospital(s), affecting ${formatNumber(gap_summary.total_additional_residents_above_benchmark)} residents above the ${formatNumber(gap_summary.benchmark.population_per_facility)} residents-per-hospital threshold.`,
      href: '/gap-analysis',
      linkLabel: 'Open gap analysis',
    })
  } else {
    insights.push({
      id: 'benchmark-met',
      severity: 'positive',
      category: 'Benchmark gap',
      title: 'All covered LGUs meet the configured hospital benchmark',
      description: `All ${province.lgu_count} LGUs meet the ${formatNumber(gap_summary.benchmark.population_per_facility)} residents-per-hospital planning assumption.`,
      href: '/gap-analysis',
      linkLabel: 'Review gap table',
    })
  }

  if (province.largest_lgu && province.smallest_lgu) {
    const ratio =
      province.smallest_lgu.population > 0
        ? (province.largest_lgu.population / province.smallest_lgu.population).toFixed(1)
        : '—'
    insights.push({
      id: 'population-concentration',
      severity: 'info',
      category: 'Population scale',
      title: `${province.largest_lgu.name} is ${ratio}× larger than ${province.smallest_lgu.name}`,
      description: `Covered LGU populations range from ${formatNumber(province.smallest_lgu.population)} to ${formatNumber(province.largest_lgu.population)} across ${province.lgu_count} LGUs in ${meta.dataset.file_name}.`,
      href: '/gap-analysis',
      linkLabel: 'Compare LGU populations',
    })
  }

  if (!meta.capabilities.geographic_coordinates?.available || data_quality.warnings > 0) {
    insights.push({
      id: 'data-limitations',
      severity: 'info',
      category: 'Data coverage & quality',
      title: `${data_quality.warnings} validation warning(s); barangay & travel-time layers absent`,
      description:
        'The workbook includes city/municipality public hospital counts only. Hospital markers use the supplemental spatial coordinates and LGU outlines are bounding boxes; barangay boundaries, beds, staffing, and travel times are unavailable.',
      href: '/data-sources',
      linkLabel: 'Inspect validation report',
    })
  }

  return insights
}
