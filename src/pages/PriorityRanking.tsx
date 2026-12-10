import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  FileText,
  GitCompareArrows,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  legacyCreateColumnHelper,
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
} from '@tanstack/react-table/legacy'
import type { SortingState } from '@tanstack/react-table'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import clsx from 'clsx'
import { useBackendContext } from '../context/BackendContext'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  fetchPriorityRankings,
  type BackendPriorityClass,
  type PriorityMethodology,
  type PriorityRow,
} from '../services/healthgapApi'
import { formatNumber } from '../utils/format'
import { priorityClassMeta } from '../utils/priorityMeta'
import { PageHeader } from '../components/common/PageHeader'
import { Card, CardHeader } from '../components/common/Card'
import { DataNotice } from '../components/common/DataNotice'
import { Disclosure } from '../components/common/Disclosure'
import { Badge } from '../components/common/Badge'
import { PriorityBadge } from '../components/common/PriorityBadge'
import { ScoreBar } from '../components/common/ScoreBar'
import { EmptyState, PageSkeleton } from '../components/common/StateViews'
import { buttonStyles } from '../components/common/Button'
import { useToast } from '../components/common/ToastProvider'
import { BackendOfflineState } from '../components/data/BackendOfflineState'

type WeightKey = 'population_per_hospital' | 'facility_gap' | 'zero_facility'

interface RankingTableRow extends PriorityRow {
  movement: number
}

const DEFAULT_WEIGHT_POINTS: Record<WeightKey, number> = {
  population_per_hospital: 50,
  facility_gap: 30,
  zero_facility: 20,
}

const CRITERION_CONFIG: {
  key: WeightKey
  label: string
  description: string
  defaultPts: number
  color: string
}[] = [
  {
    key: 'population_per_hospital',
    label: 'Residents per public hospital',
    description: 'Population ÷ max(public hospitals, 1), min-max normalized across the LGUs.',
    defaultPts: 50,
    color: '#18505F',
  },
  {
    key: 'facility_gap',
    label: 'Public hospital deficit',
    description: 'Missing hospitals at the benchmark, min-max normalized across the LGUs.',
    defaultPts: 30,
    color: '#2E7D46',
  },
  {
    key: 'zero_facility',
    label: 'Zero-facility flag',
    description: '100 points if the LGU has no public hospital; otherwise 0.',
    defaultPts: 20,
    color: '#B45309',
  },
]

const WEIGHT_PRESETS: {
  id: string
  label: string
  description: string
  weights: Record<WeightKey, number>
}[] = [
  {
    id: 'default',
    label: 'Default (50/30/20)',
    description: 'Balanced weights across hospital burden, facility deficit, and zero-facility equity.',
    weights: { population_per_hospital: 50, facility_gap: 30, zero_facility: 20 },
  },
  {
    id: 'access-first',
    label: 'Access-first',
    description: 'Prioritizes residents per public hospital above all else.',
    weights: { population_per_hospital: 70, facility_gap: 20, zero_facility: 10 },
  },
  {
    id: 'deficit-led',
    label: 'Deficit-led',
    description: 'Emphasizes unmet required hospitals at the selected benchmark.',
    weights: { population_per_hospital: 25, facility_gap: 65, zero_facility: 10 },
  },
  {
    id: 'equity-led',
    label: 'Equity-led',
    description: 'Gives the greatest weight to LGUs with no public hospital.',
    weights: { population_per_hospital: 35, facility_gap: 15, zero_facility: 50 },
  },
]

const BENCHMARK_OPTIONS = [50_000, 75_000, 100_000, 150_000, 200_000]

const columnHelper = legacyCreateColumnHelper<RankingTableRow>()

const columns = [
  columnHelper.accessor('rank', {
    id: 'rank',
    header: 'Rank',
    cell: (info) => {
      const row = info.row.original
      return (
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-ink tabular-nums">{info.getValue()}</span>
          {row.movement !== 0 ? (
            <span
              className={clsx(
                'inline-flex items-center gap-0.5 text-[10px] font-semibold',
                row.movement > 0 ? 'text-[#15803D]' : 'text-[#B91C1C]',
              )}
              title={`${Math.abs(row.movement)} place(s) ${row.movement > 0 ? 'up' : 'down'} versus default weights`}
            >
              {row.movement > 0 ? (
                <ArrowUp className="size-3" aria-hidden="true" />
              ) : (
                <ArrowDown className="size-3" aria-hidden="true" />
              )}
              {Math.abs(row.movement)}
            </span>
          ) : null}
        </div>
      )
    },
  }),
  columnHelper.accessor('name', {
    id: 'lgu',
    header: 'City / Municipality',
    cell: (info) => {
      const row = info.row.original
      return (
        <div>
          <p className="text-[13px] font-semibold text-ink">{row.name}</p>
          <p className="text-[10px] capitalize text-body">
            {row.type} · gap {row.facility_gap} hospital(s)
          </p>
        </div>
      )
    },
  }),
  columnHelper.accessor('population', {
    id: 'population',
    header: 'Population',
    cell: (info) => (
      <span className="block text-right text-xs text-body tabular-nums">
        {formatNumber(info.getValue())}
      </span>
    ),
  }),
  columnHelper.accessor('public_hospital_count', {
    id: 'facilities',
    header: 'Public hospitals',
    cell: (info) => (
      <span className="block text-right text-xs text-body tabular-nums">{info.getValue()}</span>
    ),
  }),
  columnHelper.accessor('population_per_public_hospital', {
    id: 'ratio',
    header: 'Residents / hospital',
    cell: (info) => (
      <span className="block text-right text-xs text-body tabular-nums">
        {info.getValue() !== null ? formatNumber(info.getValue()!) : '—'}
      </span>
    ),
  }),
  columnHelper.accessor('score', {
    id: 'score',
    header: 'Score',
    cell: (info) => {
      const row = info.row.original
      return (
        <div className="flex min-w-[115px] items-center justify-end gap-2">
          <ScoreBar
            value={row.score}
            color={priorityClassMeta[row.classification].color}
            height="sm"
            className="w-16 shrink-0"
            label={`${row.score.toFixed(1)} out of 100 priority score`}
          />
          <span className="text-[13px] font-semibold text-ink tabular-nums">
            {row.score.toFixed(1)}
          </span>
        </div>
      )
    },
  }),
  columnHelper.accessor('classification', {
    id: 'classification',
    header: 'Priority',
    cell: (info) => <PriorityBadge classification={info.getValue()} />,
  }),
] as unknown as LegacyColumnDef<RankingTableRow>[]

export default function PriorityRanking() {
  const { showToast } = useToast()
  const { reloadTick } = useBackendContext()
  const [searchParams] = useSearchParams()
  const lguParam = searchParams.get('lgu') ?? searchParams.get('community')

  const [weightPoints, setWeightPoints] = useState<Record<WeightKey, number>>({
    ...DEFAULT_WEIGHT_POINTS,
  })
  const [benchmark, setBenchmark] = useState<number>(100_000)
  const [search, setSearch] = useState('')
  const [classification, setClassification] = useState<'All' | BackendPriorityClass>('All')
  const [selectedId, setSelectedId] = useState<string>(() => lguParam ?? '')
  const [sorting, setSorting] = useState<SortingState>([{ id: 'rank', desc: false }])

  useEffect(() => {
    if (lguParam) setSelectedId(lguParam)
  }, [lguParam])

  const rawTotal =
    weightPoints.population_per_hospital + weightPoints.facility_gap + weightPoints.zero_facility

  const queryParams = useMemo(() => {
    const safeTotal = rawTotal > 0 ? rawTotal : 100
    const weights =
      rawTotal > 0 ? weightPoints : DEFAULT_WEIGHT_POINTS
    return {
      population_per_facility_benchmark: benchmark,
      weight_population_per_hospital: Number(
        (weights.population_per_hospital / safeTotal).toFixed(4),
      ),
      weight_facility_gap: Number((weights.facility_gap / safeTotal).toFixed(4)),
      weight_zero_facility: Number((weights.zero_facility / safeTotal).toFixed(4)),
    }
  }, [weightPoints, rawTotal, benchmark])

  const baselineQuery = useApiQuery(
    (signal) => fetchPriorityRankings({}, signal),
    [reloadTick],
  )
  const rankingsQuery = useApiQuery(
    (signal) => fetchPriorityRankings(queryParams, signal),
    [
      queryParams.population_per_facility_benchmark,
      queryParams.weight_population_per_hospital,
      queryParams.weight_facility_gap,
      queryParams.weight_zero_facility,
      reloadTick,
    ],
  )

  const baselineRanks = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of baselineQuery.data?.rows ?? []) {
      map.set(row.lgu_id, row.rank)
    }
    return map
  }, [baselineQuery.data])

  const rankings = useMemo<RankingTableRow[]>(() => {
    return (rankingsQuery.data?.rows ?? []).map((row) => ({
      ...row,
      movement: (baselineRanks.get(row.lgu_id) ?? row.rank) - row.rank,
    }))
  }, [rankingsQuery.data, baselineRanks])

  const filteredRankings = useMemo(() => {
    const term = search.trim().toLowerCase()
    return rankings.filter((row) => {
      if (classification !== 'All' && row.classification !== classification) return false
      if (!term) return true
      return (
        row.name.toLowerCase().includes(term) ||
        row.classification.toLowerCase().includes(term)
      )
    })
  }, [rankings, search, classification])

  const table = useLegacyTable({
    data: filteredRankings,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  if (rankingsQuery.isLoading && !rankingsQuery.data) {
    return <PageSkeleton />
  }

  if (rankingsQuery.status === 'error' || !rankingsQuery.data) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Explainable prioritization"
          title="Priority ranking"
          description="Rank Bulacan LGUs by relative public hospital gap using configurable weights."
        />
        <BackendOfflineState message={rankingsQuery.error} onRetry={rankingsQuery.refetch} />
      </div>
    )
  }

  const data = rankingsQuery.data
  const selectedRanking =
    rankings.find((row) => row.lgu_id === selectedId) ?? rankings[0]

  const activePreset = WEIGHT_PRESETS.find((preset) =>
    CRITERION_CONFIG.every((item) => preset.weights[item.key] === weightPoints[item.key]),
  )

  function updateWeight(key: WeightKey, value: number) {
    setWeightPoints((current) => {
      const next = { ...current, [key]: value }
      if (next.population_per_hospital + next.facility_gap + next.zero_facility === 0) {
        return current
      }
      return next
    })
  }

  function applyPreset(presetId: string) {
    const preset = WEIGHT_PRESETS.find((entry) => entry.id === presetId)
    if (!preset) return
    setWeightPoints({ ...preset.weights })
    showToast(`${preset.label} weights applied.`, 'info')
  }

  function resetWeights() {
    setWeightPoints({ ...DEFAULT_WEIGHT_POINTS })
    setBenchmark(100_000)
    showToast('Default weights and 100,000 benchmark restored.', 'info')
  }

  function clearFilters() {
    setSearch('')
    setClassification('All')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Explainable prioritization"
        title="Priority ranking"
        description="Rank the 14 Bulacan LGUs using only indicators supported by the Excel workbook. Adjusting weights or the planning benchmark recalculates scores from the backend."
        actions={
          <>
            <Link
              to={
                selectedRanking
                  ? `/scenario-planning?lgu=${selectedRanking.lgu_id}`
                  : '/scenario-planning'
              }
              className={buttonStyles({ variant: 'secondary' })}
            >
              <GitCompareArrows className="size-4" aria-hidden="true" />
              Simulate selected LGU
            </Link>
            <Link to="/reports" className={buttonStyles({ variant: 'primary' })}>
              <FileText className="size-4" aria-hidden="true" />
              Report ranking
            </Link>
          </>
        }
      />

      <DataNotice tone="info" title="Relative LGU prioritization from workbook indicators">
        Scores combine only the 3 indicators supported by the workbook (residents per public
        hospital, public hospital deficit at the benchmark, and the zero-facility flag). Travel
        time, beds, workforce, and barangay vulnerability are excluded because those fields are
        absent.
      </DataNotice>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="self-start xl:sticky xl:top-20 xl:col-span-4">
          <CardHeader
            title="Scoring weights & benchmark"
            description="Raw points are normalized to 100% by the backend API."
            action={
              <button
                type="button"
                onClick={resetWeights}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-body transition hover:bg-soft hover:text-ink"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                Reset
              </button>
            }
            icon={<SlidersHorizontal className="size-4" aria-hidden="true" />}
          />
          <div className="p-4">
            <label className="mb-3 block">
              <span className="field-label">Planning benchmark</span>
              <select
                value={benchmark}
                onChange={(event) => setBenchmark(Number(event.target.value))}
                className="field-control h-9 text-xs"
              >
                {BENCHMARK_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {formatNumber(value)} residents / hospital
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-1.5">
              {WEIGHT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  title={preset.description}
                  className={clsx(
                    'rounded-md border px-2 py-1.5 text-[11px] font-semibold transition',
                    activePreset?.id === preset.id
                      ? 'border-brand bg-brand text-white'
                      : 'border-line bg-surface text-body hover:bg-soft hover:text-ink',
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="mt-3 divide-y divide-line-soft">
              {CRITERION_CONFIG.map((criterion) => {
                const normalizedPct = (data.weights[criterion.key] ?? 0) * 100
                return (
                  <div key={criterion.key} className="py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor={`weight-${criterion.key}`}
                        className="text-xs font-semibold text-ink"
                      >
                        {criterion.label}
                      </label>
                      <span className="text-[11px] font-semibold text-ink tabular-nums">
                        {weightPoints[criterion.key]} pts
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-4 text-body">
                      {criterion.description}
                    </p>
                    <input
                      id={`weight-${criterion.key}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={weightPoints[criterion.key]}
                      onChange={(event) => updateWeight(criterion.key, Number(event.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-brand"
                    />
                    <div className="mt-1 flex items-center justify-between text-[10px] text-body">
                      <span>Normalized {normalizedPct.toFixed(1)}%</span>
                      <span className="font-mono">{criterion.defaultPts} default</span>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-1 rounded-lg border border-line-soft bg-soft/70 p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-body">Raw weight total</span>
                <span className="font-semibold text-ink tabular-nums">{rawTotal}</span>
              </div>
              <p className="mt-1 text-[10px] leading-4 text-body">
                {rawTotal === 100
                  ? 'Raw weights total 100, matching the normalized backend weights.'
                  : `Raw weights total ${rawTotal} and are normalized to 100% by the API.`}
              </p>
            </div>
          </div>
        </Card>

        <div className="space-y-4 xl:col-span-8">
          <Card>
            <div className="flex flex-col gap-3 border-b border-line-soft px-4 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Ranked Bulacan LGUs</h2>
                  <p className="text-[11px] text-body">
                    {filteredRankings.length} of {rankings.length} LGUs ·{' '}
                    {data.summary.critical} Critical · {data.summary.high} High ·{' '}
                    {data.summary.moderate} Moderate · {data.summary.low} Low
                  </p>
                </div>
                <Badge tone="teal">
                  <Activity className="mr-0.5 size-3" aria-hidden="true" />
                  {rankingsQuery.isLoading ? 'Recalculating…' : 'Backend API'}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1 sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search city or municipality…"
                    aria-label="Search ranked LGUs"
                    className="field-control h-9 pl-8 pr-8 text-xs"
                  />
                  {search ? (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-slate-400 hover:bg-soft hover:text-ink"
                      aria-label="Clear search"
                    >
                      <X className="size-3" />
                    </button>
                  ) : null}
                </div>
                <select
                  value={classification}
                  onChange={(event) =>
                    setClassification(event.target.value as 'All' | BackendPriorityClass)
                  }
                  aria-label="Filter by priority classification"
                  className="field-control h-9 w-[150px] text-xs"
                >
                  <option value="All">All priorities</option>
                  {(['Critical', 'High', 'Moderate', 'Low'] as BackendPriorityClass[]).map(
                    (item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ),
                  )}
                </select>
                {search || classification !== 'All' ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-md px-2 py-1 text-[11px] font-semibold text-brand hover:bg-brand-soft"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>

            {filteredRankings.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No LGUs match"
                description="Try a different search term or priority classification."
                action={{ label: 'Clear filters', onClick: clearFilters }}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table min-w-[760px]">
                  <thead>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <tr key={headerGroup.id}>
                        {headerGroup.headers.map((header) => {
                          const sorted = header.column.getIsSorted()
                          const numeric = ['population', 'facilities', 'ratio', 'score'].includes(
                            header.column.id,
                          )
                          return (
                            <th
                              key={header.id}
                              scope="col"
                              className={clsx(
                                numeric && 'text-right',
                                header.column.id === 'rank' && 'w-16',
                              )}
                            >
                              {header.isPlaceholder ? null : header.column.getCanSort() ? (
                                <button
                                  type="button"
                                  onClick={header.column.getToggleSortingHandler()}
                                  className={clsx(
                                    'inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-body hover:text-ink',
                                    numeric && 'flex-row-reverse',
                                  )}
                                >
                                  {header.column.columnDef.header as string}
                                  {sorted === 'asc' ? (
                                    <ArrowUp className="size-3 text-brand" aria-hidden="true" />
                                  ) : sorted === 'desc' ? (
                                    <ArrowDown className="size-3 text-brand" aria-hidden="true" />
                                  ) : (
                                    <ArrowUpDown className="size-3 text-slate-300" aria-hidden="true" />
                                  )}
                                </button>
                              ) : (
                                (header.column.columnDef.header as string)
                              )}
                            </th>
                          )
                        })}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        tabIndex={0}
                        aria-selected={row.original.lgu_id === selectedRanking?.lgu_id}
                        onClick={() => setSelectedId(row.original.lgu_id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            setSelectedId(row.original.lgu_id)
                          }
                        }}
                        className={clsx(
                          'cursor-pointer focus:bg-brand-soft/60 focus:outline-none',
                          row.original.lgu_id === selectedRanking?.lgu_id && 'bg-brand-soft/50',
                        )}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id}>
                            <table.FlexRender cell={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {selectedRanking ? (
            <ScoreDetail
              ranking={selectedRanking}
              totalLgus={rankings.length}
              thresholds={data.thresholds}
              methodology={data.methodology}
            />
          ) : null}
        </div>
      </div>
    </div>
  )
}

function ScoreDetail({
  ranking,
  totalLgus,
  thresholds,
  methodology,
}: {
  ranking: RankingTableRow
  totalLgus: number
  thresholds: Record<string, number>
  methodology: PriorityMethodology
}) {
  const meta = priorityClassMeta[ranking.classification]
  const moderate = thresholds.moderate ?? 25
  const high = thresholds.high ?? 50
  const critical = thresholds.critical ?? 75

  const segments: { classification: BackendPriorityClass; start: number; end: number }[] = [
    { classification: 'Low', start: 0, end: moderate },
    { classification: 'Moderate', start: moderate, end: high },
    { classification: 'High', start: high, end: critical },
    { classification: 'Critical', start: critical, end: 100 },
  ]

  const colorMap: Record<string, string> = {
    population_per_hospital: '#18505F',
    facility_gap: '#2E7D46',
    zero_facility: '#B45309',
  }

  return (
    <Card>
      <CardHeader
        title={`Score explanation — ${ranking.name}`}
        description={`${ranking.type === 'city' ? 'City' : 'Municipality'} in Bulacan · ${formatNumber(ranking.population)} residents`}
        action={
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <PriorityBadge classification={ranking.classification} />
            {ranking.movement !== 0 ? (
              <Badge tone={ranking.movement > 0 ? 'success' : 'danger'} dot>
                {ranking.movement > 0 ? 'Up' : 'Down'} {Math.abs(ranking.movement)} vs default
              </Badge>
            ) : null}
            <Link
              to={`/scenario-planning?lgu=${ranking.lgu_id}`}
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
            >
              <GitCompareArrows className="size-3.5" aria-hidden="true" />
              Simulate
            </Link>
          </div>
        }
      />
      <div className="grid gap-5 p-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="rounded-xl border border-line-soft bg-soft/50 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-body">
              Overall priority score
            </p>
            <div className="mt-1.5 flex items-end gap-2">
              <span className="text-[42px] font-semibold leading-none tracking-[-0.03em] text-ink tabular-nums">
                {ranking.score.toFixed(1)}
              </span>
              <span className="mb-1 text-xs text-body">/ 100</span>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-body">{meta.description}</p>

            <div className="relative mt-4">
              <div className="flex h-2.5 overflow-hidden rounded-full">
                {segments.map((segment) => {
                  const segmentMeta = priorityClassMeta[segment.classification]
                  return (
                    <div
                      key={segment.classification}
                      style={{
                        width: `${Math.max(0, segment.end - segment.start)}%`,
                        backgroundColor: segmentMeta.color,
                        opacity: segment.classification === ranking.classification ? 1 : 0.3,
                      }}
                    />
                  )
                })}
              </div>
              <div
                className="absolute w-0.5 rounded-full bg-ink"
                style={{
                  left: `calc(${Math.min(100, Math.max(0, ranking.score))}% - 1px)`,
                  top: '-4px',
                  height: '18px',
                }}
                aria-hidden="true"
              />
            </div>
            <div className="mt-2 flex justify-between text-[9px] font-medium text-body">
              <span>Low</span>
              <span>{moderate}</span>
              <span>{high}</span>
              <span>{critical}</span>
              <span>Critical</span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-line-soft pt-3">
              <div>
                <dt className="text-[10px] text-body">Rank</dt>
                <dd className="text-sm font-semibold text-ink tabular-nums">
                  #{ranking.rank} of {totalLgus}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-body">Public hospitals</dt>
                <dd className="text-sm font-semibold text-ink tabular-nums">
                  {ranking.public_hospital_count}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-body">Required at benchmark</dt>
                <dd className="text-sm font-semibold text-ink tabular-nums">
                  {ranking.required_facilities}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-body">Facility gap</dt>
                <dd className="text-sm font-semibold text-ink tabular-nums">
                  {ranking.facility_gap}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-3 rounded-lg border border-brand/15 bg-brand-soft/50 p-3">
            <p className="text-[11px] font-semibold text-ink">
              Why {ranking.name} ranks #{ranking.rank}
            </p>
            <ul className="mt-1.5 space-y-1 text-[11px] leading-5 text-body">
              {ranking.explanations.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-body">
              Supported criterion breakdown
            </h3>
            <span className="text-[10px] text-body">Higher normalized score = greater need</span>
          </div>
          <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
            {ranking.criteria.map((criterion) => (
              <div key={criterion.key} className="rounded-lg border border-line-soft p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-ink">{criterion.label}</p>
                    <p className="mt-0.5 text-[10px] text-body">
                      {formatNumber(criterion.raw_value)} {criterion.unit}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-ink tabular-nums">
                    {criterion.normalized.toFixed(1)}
                  </span>
                </div>
                <ScoreBar
                  value={criterion.normalized}
                  color={colorMap[criterion.key] ?? '#18505F'}
                  height="sm"
                  className="mt-2"
                  label={`${criterion.label} normalized score ${criterion.normalized.toFixed(1)} out of 100`}
                />
                <div className="mt-2 flex items-center justify-between text-[10px] text-body">
                  <span>Weight {(criterion.weight * 100).toFixed(1)}%</span>
                  <span className="font-semibold text-ink">
                    +{criterion.contribution.toFixed(2)} pts
                  </span>
                </div>
                <p className="mt-1.5 text-[10px] leading-4 text-body">{criterion.explanation}</p>
              </div>
            ))}
          </div>

          <Disclosure title="Scoring methodology and caveats" className="mt-3">
            <div className="space-y-2">
              <p>{methodology.summary}</p>
              <p>{methodology.normalization}</p>
              <p className="font-mono text-[10px] text-ink">{methodology.formula}</p>
              <ul className="list-disc space-y-1 pl-4">
                {methodology.caveats.map((caveat) => (
                  <li key={caveat}>{caveat}</li>
                ))}
              </ul>
            </div>
          </Disclosure>
        </div>
      </div>
    </Card>
  )
}
