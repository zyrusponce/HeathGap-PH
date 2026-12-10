import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CircleAlert,
  FileText,
  Filter,
  RotateCcw,
  Search,
  Target,
  Users,
  Waypoints,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useBackendContext } from '../context/BackendContext'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  fetchAccessibilityAnalysis,
  fetchGapAnalysis,
  fetchPopulationAnalysis,
  formatCoverageStatus,
  type CoverageStatus,
} from '../services/healthgapApi'
import { formatNumber, formatPct } from '../utils/format'
import { PageHeader } from '../components/common/PageHeader'
import { Card, CardHeader } from '../components/common/Card'
import { StatCard } from '../components/common/StatCard'
import { DataNotice } from '../components/common/DataNotice'
import { EmptyState, PageSkeleton } from '../components/common/StateViews'
import { Badge } from '../components/common/Badge'
import { Disclosure } from '../components/common/Disclosure'
import { buttonStyles } from '../components/common/Button'
import { BackendOfflineState } from '../components/data/BackendOfflineState'
import {
  axisTickStyle,
  chartColors,
  tooltipItemStyle,
  tooltipLabelStyle,
  tooltipStyle,
} from '../components/charts/chartTheme'

type SortKey = 'name' | 'population' | 'hospitals' | 'ratio' | 'required' | 'gap'

const BENCHMARK_PRESETS = [50_000, 75_000, 100_000, 150_000, 200_000]
const DEFAULT_BENCHMARK = 100_000

export default function GapAnalysis() {
  const { reloadTick } = useBackendContext()
  const [benchmark, setBenchmark] = useState<number>(DEFAULT_BENCHMARK)
  const [lguType, setLguType] = useState<'all' | 'city' | 'municipality'>('all')
  const [coverageStatus, setCoverageStatus] = useState<'all' | CoverageStatus>('all')
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('gap')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')

  const gapQuery = useApiQuery(
    (signal) => fetchGapAnalysis(benchmark, signal),
    [benchmark, reloadTick],
  )
  const populationQuery = useApiQuery(
    (signal) => fetchPopulationAnalysis(signal),
    [reloadTick],
  )
  const accessibilityQuery = useApiQuery(
    (signal) => fetchAccessibilityAnalysis(signal),
    [reloadTick],
  )

  const gapData = gapQuery.data
  const rows = gapData?.analysis.rows ?? []

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (lguType !== 'all' && row.type !== lguType) return false
      if (coverageStatus !== 'all' && row.coverage_status !== coverageStatus) return false
      if (term && !row.name.toLowerCase().includes(term)) return false
      return true
    })
  }, [rows, lguType, coverageStatus, search])

  const sortedRows = useMemo(() => {
    const dir = sortDirection === 'asc' ? 1 : -1
    return [...filteredRows].sort((a, b) => {
      switch (sortKey) {
        case 'name':
          return a.name.localeCompare(b.name) * dir
        case 'population':
          return (a.population - b.population) * dir
        case 'hospitals':
          return (a.public_hospital_count - b.public_hospital_count) * dir
        case 'ratio':
          return (
            ((a.population_per_public_hospital ?? Number.MAX_SAFE_INTEGER) -
              (b.population_per_public_hospital ?? Number.MAX_SAFE_INTEGER)) *
            dir
          )
        case 'required':
          return (a.required_facilities - b.required_facilities) * dir
        case 'gap':
          return (a.facility_gap - b.facility_gap || a.population - b.population) * dir
      }
    })
  }, [filteredRows, sortKey, sortDirection])

  if (gapQuery.isLoading && !gapData) {
    return <PageSkeleton />
  }

  if (gapQuery.status === 'error' || !gapData) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Demand vs. supply"
          title="Healthcare gap analysis"
          description="Compare LGU populations against listed public hospitals using a configurable planning benchmark."
        />
        <BackendOfflineState message={gapQuery.error} onRetry={gapQuery.refetch} />
      </div>
    )
  }

  const { analysis, meta } = gapData
  const { summary } = analysis
  const popAnalysis = populationQuery.data?.analysis
  const accessAnalysis = accessibilityQuery.data?.analysis

  const totalFilteredPop = filteredRows.reduce((sum, r) => sum + r.population, 0)
  const totalFilteredHospitals = filteredRows.reduce((sum, r) => sum + r.public_hospital_count, 0)
  const totalFilteredGap = filteredRows.reduce((sum, r) => sum + r.facility_gap, 0)
  const totalFilteredRequired = filteredRows.reduce((sum, r) => sum + r.required_facilities, 0)
  const filteredAboveBenchmark = filteredRows.reduce(
    (sum, r) => sum + r.additional_residents_above_benchmark,
    0,
  )

  const hasFilters =
    benchmark !== DEFAULT_BENCHMARK ||
    lguType !== 'all' ||
    coverageStatus !== 'all' ||
    search.trim() !== ''

  function resetFilters() {
    setBenchmark(DEFAULT_BENCHMARK)
    setLguType('all')
    setCoverageStatus('all')
    setSearch('')
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDirection(key === 'name' ? 'asc' : 'desc')
    }
  }

  const sortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="size-3 text-slate-300" aria-hidden="true" />
    return sortDirection === 'asc' ? (
      <ArrowUp className="size-3 text-brand" aria-hidden="true" />
    ) : (
      <ArrowDown className="size-3 text-brand" aria-hidden="true" />
    )
  }

  const gapChartData = sortedRows.map((row) => ({
    name: row.name.replace('City of ', '').replace('Municipality of ', ''),
    existing: row.public_hospital_count,
    gap: row.facility_gap,
  }))

  const popChartData = (popAnalysis?.rows ?? [])
    .filter((row) => filteredRows.some((item) => item.lgu_id === row.lgu_id))
    .map((row) => ({
      name: row.name.replace('City of ', '').replace('Municipality of ', ''),
      population: row.population,
      share: row.population_share_pct,
    }))

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Demand vs. supply"
        title="Healthcare gap analysis"
        description="Compare Bulacan LGU 2024 PSA populations against listed public hospitals using a configurable residents-per-hospital planning benchmark."
        actions={
          <>
            <Link to="/priority-ranking" className={buttonStyles({ variant: 'secondary' })}>
              <Target className="size-4" aria-hidden="true" />
              Rank priorities
            </Link>
            <Link to="/reports" className={buttonStyles({ variant: 'primary' })}>
              <FileText className="size-4" aria-hidden="true" />
              Report this analysis
            </Link>
          </>
        }
      />

      <Card className="p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-md bg-soft text-brand">
              <Filter className="size-3.5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-ink">Benchmark & LGU filters</p>
              <p className="text-[10px] text-body">
                Adjusting the benchmark recalculates required hospitals and deficits via the backend.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasFilters}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-body transition hover:bg-soft hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Reset filters
          </button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="field-label">Planning benchmark (residents / hospital)</span>
            <select
              className="field-control h-9"
              value={benchmark}
              onChange={(event) => setBenchmark(Number(event.target.value))}
            >
              {BENCHMARK_PRESETS.map((value) => (
                <option key={value} value={value}>
                  {formatNumber(value)} residents per hospital
                  {value === DEFAULT_BENCHMARK ? ' (default)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">LGU classification</span>
            <select
              className="field-control h-9"
              value={lguType}
              onChange={(event) => setLguType(event.target.value as 'all' | 'city' | 'municipality')}
            >
              <option value="all">All LGUs (Cities & Municipalities)</option>
              <option value="city">Cities only</option>
              <option value="municipality">Municipalities only</option>
            </select>
          </label>
          <label className="block">
            <span className="field-label">Benchmark status</span>
            <select
              className="field-control h-9"
              value={coverageStatus}
              onChange={(event) =>
                setCoverageStatus(event.target.value as 'all' | CoverageStatus)
              }
            >
              <option value="all">All statuses</option>
              <option value="below_benchmark">Below benchmark</option>
              <option value="meets_benchmark">Meets benchmark</option>
              <option value="no_public_hospital">No public hospital</option>
            </select>
          </label>
          <label className="block">
            <span className="field-label">Search LGU</span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Filter city or municipality…"
                className="field-control h-9 pl-8 text-xs"
              />
            </div>
          </label>
        </div>

        <DataNotice tone="info" compact className="mt-3">
          {analysis.benchmark.note} Active benchmark:{' '}
          <strong>{formatNumber(analysis.benchmark.population_per_facility)}</strong> residents per
          public hospital ({analysis.benchmark.source.replace('_', ' ')}).
        </DataNotice>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Population in view"
          value={formatNumber(totalFilteredPop)}
          icon={Users}
          supporting={`${filteredRows.length} of ${rows.length} LGUs · ${popAnalysis ? `${popAnalysis.top_3_population_share_pct.toFixed(1)}% in top 3` : '2024 PSA Census'}.`}
          tone="brand"
        />
        <StatCard
          label="Listed public hospitals"
          value={formatNumber(totalFilteredHospitals)}
          icon={Building2}
          supporting={`${totalFilteredRequired} required at ${formatNumber(benchmark)} residents/hospital.`}
          tone="teal"
        />
        <StatCard
          label="Estimated hospital gap"
          value={formatNumber(totalFilteredGap)}
          icon={Target}
          supporting={`${summary.lgu_below_benchmark} of ${rows.length} LGUs below benchmark overall.`}
          tone={totalFilteredGap > 0 ? 'warning' : 'teal'}
        />
        <StatCard
          label="Residents above benchmark"
          value={formatNumber(filteredAboveBenchmark)}
          icon={Waypoints}
          supporting="Population exceeding existing hospitals × benchmark."
          tone={filteredAboveBenchmark > 0 ? 'danger' : 'teal'}
        />
      </div>

      {filteredRows.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No LGUs match these filters"
            description="Widen the LGU type, benchmark status, or search filter to inspect the dataset."
            action={{ label: 'Reset filters', onClick: resetFilters }}
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader
                title="Existing hospitals vs. estimated gap"
                description={`Stacked existing public hospitals and additional hospitals needed at ${formatNumber(benchmark)} residents/hospital.`}
                action={<Badge tone="neutral">{filteredRows.length} LGUs</Badge>}
              />
              <div className="px-5 py-5">
                <div
                  className="w-full"
                  style={{ height: Math.max(280, gapChartData.length * 28 + 40) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={gapChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 24, bottom: 0, left: 4 }}
                      barCategoryGap={8}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={axisTickStyle} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={126}
                        axisLine={false}
                        tickLine={false}
                        tick={{ ...axisTickStyle, fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                      />
                      <Bar
                        dataKey="existing"
                        name="Existing public hospitals"
                        stackId="hospitals"
                        fill={chartColors.teal}
                        barSize={14}
                      />
                      <Bar
                        dataKey="gap"
                        name="Estimated hospital gap"
                        stackId="hospitals"
                        fill={chartColors.orange}
                        radius={[0, 4, 4, 0]}
                        barSize={14}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>

            <Card className="xl:col-span-5">
              <CardHeader
                title="Population distribution by LGU"
                description="2024 PSA Census population column from LGU Population Summary."
                action={
                  popAnalysis ? (
                    <Badge tone="brand">
                      Top 3: {formatPct(popAnalysis.top_3_population_share_pct)}
                    </Badge>
                  ) : null
                }
              />
              <div className="px-5 py-5">
                <div
                  className="w-full"
                  style={{ height: Math.max(280, popChartData.length * 28 + 40) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={popChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 24, bottom: 0, left: 4 }}
                      barCategoryGap={8}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} horizontal={false} />
                      <XAxis
                        type="number"
                        tickFormatter={(val) => `${Math.round(Number(val) / 1000)}k`}
                        tick={axisTickStyle}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        axisLine={false}
                        tickLine={false}
                        tick={{ ...axisTickStyle, fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelStyle={tooltipLabelStyle}
                        itemStyle={tooltipItemStyle}
                        formatter={(value) => [formatNumber(Number(value)), '2024 Population']}
                      />
                      <Bar
                        dataKey="population"
                        name="2024 Population"
                        fill={chartColors.brand}
                        radius={[0, 4, 4, 0]}
                        barSize={14}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>
          </div>

          {accessAnalysis ? (
            <Card className="border-[#FED7AA] bg-[#FFFBEB]/60 p-4">
              <div className="flex items-start gap-3">
                <CircleAlert className="mt-0.5 size-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-ink">
                      Travel-time & proximity accessibility unavailable
                    </p>
                    <Badge tone="warning">Missing geospatial data</Badge>
                  </div>
                  <p className="text-xs leading-5 text-body">{accessAnalysis.reason}</p>
                  <p className="text-[11px] text-body">
                    <strong className="text-ink">Missing fields:</strong>{' '}
                    {accessAnalysis.missing_fields.join(', ')}.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader
              title="LGU gap comparison table"
              description="Click column headings to sort. Each row links back to its exact Excel worksheet row."
              action={<Badge tone="neutral">{sortedRows.length} LGUs</Badge>}
            />
            <div className="overflow-x-auto">
              <table className="data-table min-w-[900px]">
                <thead>
                  <tr>
                    <th scope="col">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-body hover:text-ink"
                      >
                        City / Municipality
                        {sortIcon('name')}
                      </button>
                    </th>
                    <th scope="col" className="text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('population')}
                        className="inline-flex flex-row-reverse items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-body hover:text-ink"
                      >
                        Population
                        {sortIcon('population')}
                      </button>
                    </th>
                    <th scope="col" className="text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('hospitals')}
                        className="inline-flex flex-row-reverse items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-body hover:text-ink"
                      >
                        Public hospitals
                        {sortIcon('hospitals')}
                      </button>
                    </th>
                    <th scope="col" className="text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('ratio')}
                        className="inline-flex flex-row-reverse items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-body hover:text-ink"
                      >
                        Residents / hospital
                        {sortIcon('ratio')}
                      </button>
                    </th>
                    <th scope="col" className="text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('required')}
                        className="inline-flex flex-row-reverse items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-body hover:text-ink"
                      >
                        Required
                        {sortIcon('required')}
                      </button>
                    </th>
                    <th scope="col" className="text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('gap')}
                        className="inline-flex flex-row-reverse items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-body hover:text-ink"
                      >
                        Facility gap
                        {sortIcon('gap')}
                      </button>
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col">Workbook source</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row) => {
                    const statusBadge = formatCoverageStatus(row.coverage_status)
                    return (
                      <tr key={row.lgu_id}>
                        <td>
                          <Link
                            to={`/priority-ranking?lgu=${row.lgu_id}`}
                            className="group"
                          >
                            <span className="block text-[13px] font-semibold text-ink group-hover:text-brand">
                              {row.name}
                            </span>
                            <span className="block text-[11px] capitalize text-body">
                              {row.type} · {row.public_hospitals_per_10k.toFixed(2)} hospitals / 10k
                            </span>
                          </Link>
                        </td>
                        <td className="text-right text-xs text-ink tabular-nums">
                          {formatNumber(row.population)}
                        </td>
                        <td className="text-right text-xs text-body tabular-nums">
                          {row.public_hospital_count}
                        </td>
                        <td className="text-right text-xs text-body tabular-nums">
                          {row.population_per_public_hospital !== null
                            ? formatNumber(row.population_per_public_hospital)
                            : '—'}
                        </td>
                        <td className="text-right text-xs text-body tabular-nums">
                          {row.required_facilities}
                        </td>
                        <td className="text-right text-xs font-semibold text-ink tabular-nums">
                          {row.facility_gap}
                        </td>
                        <td>
                          <Badge tone={statusBadge.tone} dot>
                            {statusBadge.label}
                          </Badge>
                        </td>
                        <td className="text-[11px] text-body">
                          {row.source.sheet} · row {row.source.row}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Disclosure title="Gap calculation methodology and dataset limitations">
            <div className="space-y-3">
              <div>
                <p className="font-semibold text-ink">Methodology</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {analysis.methodology.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-ink">Dataset limitations</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {meta.limitations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Disclosure>
        </>
      )}
    </div>
  )
}
