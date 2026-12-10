import {
  compareScenario,
  fetchAccessibilityAnalysis,
  fetchFacilities,
  fetchGapAnalysis,
  fetchPopulationAnalysis,
  fetchPriorityRankings,
  formatOwnershipLabel,
} from '../services/healthgapApi'
import type { ReportContent, ReportPeriod, ReportTableRow, ReportType } from '../types/report'
import { formatDateNumeric, formatNumber, formatPct } from './format'

export interface BackendReportRequest {
  type: ReportType
  area: 'province' | 'lgu'
  lguId: string
  period: ReportPeriod
  benchmark: number
}

export const reportTypeOptions: {
  type: ReportType
  label: string
  description: string
}[] = [
  {
    type: 'gap',
    label: 'Healthcare Gap Assessment',
    description: 'LGU population, public hospital counts, and planning-benchmark gaps.',
  },
  {
    type: 'facilities',
    label: 'Public Hospital Distribution',
    description: 'Listed public hospitals, ownership mix, and 24/7 coverage from the workbook.',
  },
  {
    type: 'rankings',
    label: 'Priority LGU Rankings',
    description: 'Explainable 3-criterion scores, classifications, and methodology caveats.',
  },
  {
    type: 'geographic',
    label: 'Geographic & Coverage Limitations',
    description: 'Population concentration alongside explicit missing geospatial inputs.',
  },
  {
    type: 'scenario',
    label: 'Scenario Comparison',
    description: 'Baseline vs. adding 1 hypothetical public hospital in the selected LGU.',
  },
]

export const reportMeta: Record<
  ReportType,
  { title: string; subtitle: string; description: string }
> = {
  gap: {
    title: 'Healthcare Gap Assessment',
    subtitle: 'Bulacan Public Hospital Demand vs. Supply',
    description: 'Compares 2024 PSA LGU populations against listed public hospitals at the chosen benchmark.',
  },
  facilities: {
    title: 'Public Hospital Distribution Briefing',
    subtitle: 'Bulacan Public Hospitals Directory Summary',
    description: 'Summarizes all 15 listed public hospitals, ownership levels, and 24/7 operations.',
  },
  rankings: {
    title: 'Priority LGU Rankings Briefing',
    subtitle: 'Explainable Multi-Criteria Prioritization',
    description: 'Ranks the 14 Bulacan LGUs using residents per public hospital, public hospital deficit, and the zero-facility flag.',
  },
  geographic: {
    title: 'Geographic Coverage & Data Limitations',
    subtitle: 'Spatial Granularity & Missing Geodata Assessment',
    description: 'Documents city/municipality coverage and why barangay/travel-time indicators are unavailable.',
  },
  scenario: {
    title: 'Hypothetical Hospital Scenario Briefing',
    subtitle: 'Baseline vs. +1 Public Hospital Simulation',
    description: 'Evaluates adding 1 hypothetical public hospital without altering the source Excel file.',
  },
}

export async function buildBackendReportContent(
  request: BackendReportRequest,
  signal?: AbortSignal,
): Promise<ReportContent> {
  const [gapsRes, rankingsRes, facilitiesRes, popRes, accessRes] = await Promise.all([
    fetchGapAnalysis(request.benchmark, signal),
    fetchPriorityRankings({ population_per_facility_benchmark: request.benchmark }, signal),
    fetchFacilities({}, signal),
    fetchPopulationAnalysis(signal),
    fetchAccessibilityAnalysis(signal),
  ])

  const meta = gapsRes.meta
  const dataset = meta.dataset
  const allGapRows = gapsRes.analysis.rows
  const allRankRows = rankingsRes.rows
  const allFacilities = facilitiesRes.rows

  const selectedLgu =
    request.area === 'lgu'
      ? allGapRows.find((row) => row.lgu_id === request.lguId) ?? allGapRows[0]
      : undefined

  const scopedGaps = selectedLgu ? [selectedLgu] : allGapRows
  const scopedFacilities = selectedLgu
    ? allFacilities.filter((f) => f.lgu_id === selectedLgu.lgu_id)
    : allFacilities
  const scopedRankings = selectedLgu
    ? allRankRows.filter((r) => r.lgu_id === selectedLgu.lgu_id)
    : allRankRows

  const scopedPopulation = scopedGaps.reduce((sum, row) => sum + row.population, 0)
  const scopedHospitalCount = scopedGaps.reduce((sum, row) => sum + row.public_hospital_count, 0)
  const scopedGapCount = scopedGaps.reduce((sum, row) => sum + row.facility_gap, 0)
  const scopedRequired = scopedGaps.reduce((sum, row) => sum + row.required_facilities, 0)
  const residentsPerHospital =
    scopedHospitalCount > 0 ? scopedPopulation / scopedHospitalCount : null

  const scopeLabel = selectedLgu
    ? `${selectedLgu.name} (${selectedLgu.type})`
    : `Province of Bulacan · ${dataset.lgu_count} LGUs in workbook`

  const rankLookup = new Map(allRankRows.map((row) => [row.lgu_id, row]))

  const baseTable: ReportTableRow[] = scopedGaps.slice(0, 14).map((row) => {
    const rank = rankLookup.get(row.lgu_id)
    return {
      label: row.name,
      population: formatNumber(row.population),
      facilities: String(row.public_hospital_count),
      coverage:
        row.population_per_public_hospital !== null
          ? `${formatNumber(row.population_per_public_hospital)} / hosp.`
          : '—',
      priority: rank?.classification ?? '—',
    }
  })

  const sources = [
    `Excel workbook: ${dataset.file_name} (SHA-256 ${dataset.sha256.slice(0, 12)}…)`,
    dataset.source_note ?? 'Source note from workbook: Bulacan Healthcare Facilities & 2024 PSA Census',
    `Worksheets: ${dataset.worksheets.join(', ')} (${dataset.lgu_count} LGUs, ${dataset.public_hospital_count} public hospitals)`,
    `Planning benchmark applied: ${formatNumber(request.benchmark)} residents per public hospital (${gapsRes.analysis.benchmark.source.replace('_', ' ')})`,
  ]

  const limitations = meta.limitations
  const generatedAt = `${formatDateNumeric(new Date())} · ${request.period}`
  const metaHeader = reportMeta[request.type]

  if (request.type === 'scenario') {
    const targetId = selectedLgu?.lgu_id ?? allRankRows[0]?.lgu_id ?? allGapRows[0]?.lgu_id
    const scenario = await compareScenario(
      {
        lgu_id: targetId,
        intervention: 'add_facility',
        count: 1,
        population_per_facility_benchmark: request.benchmark,
      },
      signal,
    )

    const b = scenario.baseline
    const p = scenario.proposed
    const d = scenario.delta

    return {
      title: metaHeader.title,
      subtitle: `${metaHeader.subtitle} · ${scenario.affected_lgu.name}`,
      scopeLabel,
      generatedAt,
      executiveSummary:
        p && d
          ? `Adding 1 hypothetical public hospital in ${scenario.affected_lgu.name} increases its listed count from ${b.public_hospital_count} to ${p.public_hospital_count}, reducing residents per public hospital from ${b.population_per_public_hospital ? formatNumber(b.population_per_public_hospital) : '—'} to ${p.population_per_public_hospital ? formatNumber(p.population_per_public_hospital) : '—'} and lowering the facility gap from ${b.facility_gap} to ${p.facility_gap} at the ${formatNumber(request.benchmark)} benchmark.`
          : `Baseline report for ${scenario.affected_lgu.name}.`,
      kpis: [
        {
          label: 'Public hospitals',
          value: p ? `${b.public_hospital_count} → ${p.public_hospital_count}` : String(b.public_hospital_count),
          note: 'Baseline to proposed',
        },
        {
          label: 'Residents / hospital',
          value:
            p?.population_per_public_hospital !== null && p?.population_per_public_hospital !== undefined
              ? formatNumber(p.population_per_public_hospital)
              : '—',
          note: `Down from ${b.population_per_public_hospital ? formatNumber(b.population_per_public_hospital) : '—'}`,
        },
        {
          label: 'Facility gap',
          value: p ? `${b.facility_gap} → ${p.facility_gap}` : String(b.facility_gap),
          note: `Required: ${b.required_facilities}`,
        },
        {
          label: 'Priority score',
          value: p ? `${p.priority_score.toFixed(1)}` : b.priority_score.toFixed(1),
          note: p ? `Rank #${b.rank} → #${p.rank}` : `Rank #${b.rank}`,
        },
      ],
      chart: {
        title: 'Baseline vs. proposed priority score (0–100)',
        data: [
          { name: 'Baseline', value: Number(b.priority_score.toFixed(1)) },
          ...(p ? [{ name: 'Proposed (+1 hosp.)', value: Number(p.priority_score.toFixed(1)) }] : []),
        ],
        unit: '',
      },
      tableTitle: 'Scenario comparison summary',
      table: [
        {
          label: `${scenario.affected_lgu.name} (Baseline)`,
          population: formatNumber(b.population),
          facilities: String(b.public_hospital_count),
          coverage: b.population_per_public_hospital
            ? `${formatNumber(b.population_per_public_hospital)} / hosp.`
            : '—',
          priority: b.priority_classification,
        },
        ...(p
          ? [
              {
                label: `${scenario.affected_lgu.name} (Proposed +1)`,
                population: formatNumber(p.population),
                facilities: String(p.public_hospital_count),
                coverage: p.population_per_public_hospital
                  ? `${formatNumber(p.population_per_public_hospital)} / hosp.`
                  : '—',
                priority: p.priority_classification,
              },
            ]
          : []),
      ],
      findings: [
        ...scenario.assumptions,
        ...(scenario.province
          ? [
              `Province-wide public hospitals in the covered set would rise from ${dataset.public_hospital_count} to ${scenario.province.public_hospital_count}, lowering total facility gap to ${scenario.province.total_facility_gap}.`,
            ]
          : []),
      ],
      sources,
      limitations: [...scenario.limitations, ...limitations.slice(0, 3)],
      recommendations: [
        `Validate whether ${scenario.affected_lgu.name} has land, staffing, and referral capacity before capital planning.`,
        'Collect bed-capacity and workforce counts to evaluate facility expansion alongside new construction.',
      ],
    }
  }

  if (request.type === 'facilities') {
    const ownershipCounts = new Map<string, number>()
    for (const facility of scopedFacilities) {
      const label = formatOwnershipLabel(facility.ownership_level)
      ownershipCounts.set(label, (ownershipCounts.get(label) ?? 0) + 1)
    }

    return {
      title: metaHeader.title,
      subtitle: metaHeader.subtitle,
      scopeLabel,
      generatedAt,
      executiveSummary: `The workbook lists ${scopedFacilities.length} public hospital(s) across ${scopedGaps.length} covered LGU(s) serving ${formatNumber(scopedPopulation)} residents. ${scopedFacilities.filter((f) => f.is_24_7).length} of the listed hospital(s) are marked 24/7 in their classification.`,
      kpis: [
        {
          label: 'Listed public hospitals',
          value: formatNumber(scopedFacilities.length),
          note: 'From Public Hospitals sheet',
        },
        {
          label: '24/7 hospitals',
          value: formatNumber(scopedFacilities.filter((f) => f.is_24_7).length),
          note: 'Tagged in classification text',
        },
        {
          label: 'Residents / hospital',
          value: residentsPerHospital ? formatNumber(residentsPerHospital) : '—',
          note: `${formatNumber(scopedPopulation)} residents`,
        },
        {
          label: 'Mappable coordinates',
          value: formatNumber(scopedFacilities.filter((facility) => facility.mappable).length),
          note: 'WGS84 from spatial dataset',
        },
      ],
      chart: {
        title: 'Public hospitals by ownership level',
        data: Array.from(ownershipCounts.entries()).map(([name, value]) => ({ name, value })),
        unit: '',
      },
      tableTitle: 'Listed public hospitals',
      table: scopedFacilities.slice(0, 12).map((facility) => {
        const lgu = allGapRows.find((r) => r.lgu_id === facility.lgu_id)
        const rank = facility.lgu_id ? rankLookup.get(facility.lgu_id) : undefined
        return {
          label: `${facility.name} (${facility.municipality})`,
          population: lgu ? formatNumber(lgu.population) : '—',
          facilities: facility.is_24_7 ? '24/7' : 'Listed',
          coverage: formatOwnershipLabel(facility.ownership_level),
          priority: rank?.classification ?? '—',
        }
      }),
      findings: [
        `All ${scopedFacilities.length} listed facilities are public hospitals; private hospitals, RHUs, and BHS are absent from the workbook.`,
        'City of Malolos has 2 listed public hospitals; the other 13 represented LGUs each have 1.',
        'Two precomputed columns in LGU Population Summary (Public Hospital Count and Population per Public Hospital) are blank in the source workbook and recalculated by the backend.',
      ],
      sources,
      limitations,
      recommendations: [
        'Integrate DOH National Health Facility Registry (NHFR) data to include RHUs, BHS, private hospitals, beds, and staffing.',
        'Add verified facility coordinates to enable spatial catchment analysis.',
      ],
    }
  }

  if (request.type === 'rankings') {
    const top = scopedRankings[0]
    return {
      title: metaHeader.title,
      subtitle: metaHeader.subtitle,
      scopeLabel,
      generatedAt,
      executiveSummary: top
        ? `Under the default 3-criterion weights (50% residents per public hospital, 30% public hospital deficit, 20% zero-facility flag) and ${formatNumber(request.benchmark)} benchmark, ${top.name} ranks #${top.rank} with a score of ${top.score.toFixed(1)}/100 (${top.classification}).`
        : 'Priority ranking summary.',
      kpis: [
        {
          label: 'Top ranked LGU',
          value: top ? `#${top.rank}` : '—',
          note: top ? `${top.name} (${top.score.toFixed(1)})` : 'No data',
        },
        {
          label: 'Critical LGUs',
          value: String(rankingsRes.summary.critical),
          note: 'Score ≥ 75',
        },
        {
          label: 'High priority LGUs',
          value: String(rankingsRes.summary.high),
          note: 'Score 50–74.9',
        },
        {
          label: 'Moderate / Low',
          value: `${rankingsRes.summary.moderate} / ${rankingsRes.summary.low}`,
          note: 'Relative to 14 covered LGUs',
        },
      ],
      chart: {
        title: 'Priority score by LGU (0–100)',
        data: scopedRankings.slice(0, 10).map((row) => ({
          name: row.name.replace('City of ', '').replace('Municipality of ', ''),
          value: Number(row.score.toFixed(1)),
        })),
        unit: '',
      },
      tableTitle: 'LGU priority rankings',
      table: scopedRankings.slice(0, 12).map((row) => ({
        label: `#${row.rank} ${row.name}`,
        population: formatNumber(row.population),
        facilities: String(row.public_hospital_count),
        coverage: `${row.score.toFixed(1)} / 100`,
        priority: row.classification,
      })),
      findings: [
        ...rankingsRes.methodology.caveats.slice(0, 3),
        `Rankings use only the 3 indicators supported by the workbook; travel time, beds, and workforce are omitted.`,
      ],
      sources,
      limitations,
      recommendations: [
        'Use Scenario Planning to test how adding public hospital capacity shifts top-ranked LGUs.',
        'Validate priority weights and benchmark assumptions with Bulacan Provincial Health Office stakeholders.',
      ],
    }
  }

  if (request.type === 'geographic') {
    return {
      title: metaHeader.title,
      subtitle: metaHeader.subtitle,
      scopeLabel,
      generatedAt,
      executiveSummary: `The workbook covers ${popRes.analysis.lgu_count} cities and municipalities totaling ${formatNumber(popRes.analysis.total_population)} residents, with the top 3 LGUs accounting for ${formatPct(popRes.analysis.top_3_population_share_pct)} of total population. Hospital coordinates come from the supplemental Bulacan spatial dataset, LGU outlines are bounding boxes, and barangay boundaries plus travel-time accessibility remain unavailable.`,
      kpis: [
        {
          label: 'Geographic unit',
          value: 'LGU',
          note: 'City / Municipality only',
        },
        {
          label: 'Top 3 LGU share',
          value: formatPct(popRes.analysis.top_3_population_share_pct),
          note: 'Concentration of population',
        },
        {
          label: 'Barangay records',
          value: '0',
          note: 'Not in workbook',
        },
        {
          label: 'Travel-time analysis',
          value: 'Unavailable',
          note: 'No road network or official boundaries',
        },
      ],
      chart: {
        title: 'Population share by LGU (%)',
        data: popRes.analysis.rows.slice(0, 10).map((row) => ({
          name: row.name.replace('City of ', '').replace('Municipality of ', ''),
          value: Number(row.population_share_pct.toFixed(1)),
        })),
        unit: '%',
      },
      tableTitle: 'LGU geographic & population summary',
      table: baseTable,
      findings: [
        accessRes.analysis.reason,
        `Missing geospatial fields: ${accessRes.analysis.missing_fields.join(', ')}.`,
        `Covered LGUs range from ${popRes.analysis.smallest_lgu?.name ?? '—'} (${formatNumber(popRes.analysis.smallest_lgu?.population ?? 0)}) to ${popRes.analysis.largest_lgu?.name ?? '—'} (${formatNumber(popRes.analysis.largest_lgu?.population ?? 0)}).`,
      ],
      sources,
      limitations,
      recommendations: [
        'Supply verified PSA PSGC / NAMRIA city, municipality, and barangay boundary GeoJSON files.',
        'Geocode the 15 public hospitals using verified DOH coordinates before computing catchment travel times.',
      ],
    }
  }

  // Default: 'gap'
  return {
    title: metaHeader.title,
    subtitle: metaHeader.subtitle,
    scopeLabel,
    generatedAt,
    executiveSummary: `Across ${scopedGaps.length} covered Bulacan LGU(s) (${formatNumber(scopedPopulation)} residents), ${scopedHospitalCount} public hospital(s) are listed. Against the ${formatNumber(request.benchmark)} residents-per-hospital planning benchmark, ${scopedRequired} public hospital(s) would be required, leaving an estimated gap of ${scopedGapCount} public hospital(s).`,
    kpis: [
      {
        label: 'Covered population',
        value: formatNumber(scopedPopulation),
        note: `${scopedGaps.length} LGU(s) in scope`,
      },
      {
        label: 'Public hospitals',
        value: formatNumber(scopedHospitalCount),
        note: `${scopedRequired} required at benchmark`,
      },
      {
        label: 'Estimated facility gap',
        value: formatNumber(scopedGapCount),
        note: `${gapsRes.analysis.summary.lgu_below_benchmark} of ${allGapRows.length} LGUs below benchmark`,
      },
      {
        label: 'Residents / hospital',
        value: residentsPerHospital ? formatNumber(residentsPerHospital) : '—',
        note: `${formatNumber(gapsRes.analysis.summary.total_additional_residents_above_benchmark)} above benchmark`,
      },
    ],
    chart: {
      title: 'Estimated public hospital gap by LGU',
      data: scopedGaps.slice(0, 10).map((row) => ({
        name: row.name.replace('City of ', '').replace('Municipality of ', ''),
        value: row.facility_gap,
      })),
      unit: '',
    },
    tableTitle: 'LGU healthcare gap summary',
    table: baseTable,
    findings: [
      ...gapsRes.analysis.methodology.slice(0, 3),
      `Highest estimated facility gap: ${gapsRes.analysis.summary.highest_gap_lgu ?? 'None'}.`,
    ],
    sources,
    limitations,
    recommendations: [
      'Prioritize feasibility review in LGUs with the largest residents-per-hospital ratios and facility deficits.',
      'Supplement the workbook with RHU/BHS, bed capacity, and workforce data before finalizing budget allocations.',
    ],
  }
}
