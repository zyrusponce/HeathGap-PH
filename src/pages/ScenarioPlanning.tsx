import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Building2,
  Calculator,
  GitCompareArrows,
  ListOrdered,
  MinusCircle,
  PlusCircle,
  RotateCcw,
  Target,
  UserPlus,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import clsx from 'clsx'
import { useBackendContext } from '../context/BackendContext'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  compareScenario,
  fetchCommunities,
  fetchFacilities,
  formatOwnershipLabel,
  type ScenarioIntervention,
  type ScenarioResponse,
} from '../services/healthgapApi'
import { formatNumber } from '../utils/format'
import { PageHeader } from '../components/common/PageHeader'
import { Card, CardHeader } from '../components/common/Card'
import { StatCard } from '../components/common/StatCard'
import { DataNotice } from '../components/common/DataNotice'
import { Badge } from '../components/common/Badge'
import { PriorityBadge } from '../components/common/PriorityBadge'
import { Button, buttonStyles } from '../components/common/Button'
import { PageSkeleton } from '../components/common/StateViews'
import { useToast } from '../components/common/ToastProvider'
import { BackendOfflineState } from '../components/data/BackendOfflineState'
import {
  axisTickStyle,
  chartColors,
  tooltipItemStyle,
  tooltipLabelStyle,
  tooltipStyle,
} from '../components/charts/chartTheme'

const BENCHMARK_OPTIONS = [50_000, 75_000, 100_000, 150_000, 200_000]

const INTERVENTION_OPTIONS: {
  id: ScenarioIntervention
  label: string
  description: string
  supported: boolean
  icon: typeof PlusCircle
}[] = [
  {
    id: 'add_facility',
    label: 'Add public hospital(s)',
    description: 'Model adding 1 or more public hospitals in the selected LGU.',
    supported: true,
    icon: PlusCircle,
  },
  {
    id: 'remove_facility',
    label: 'Remove public hospital(s)',
    description: 'Stress-test losing an existing public hospital from the LGU count.',
    supported: true,
    icon: MinusCircle,
  },
  {
    id: 'expand_facility',
    label: 'Expand existing hospital',
    description: 'Unavailable: no bed, service, or capacity columns in workbook.',
    supported: false,
    icon: Building2,
  },
  {
    id: 'add_personnel',
    label: 'Add healthcare personnel',
    description: 'Unavailable: no doctor, nurse, or midwife counts in workbook.',
    supported: false,
    icon: UserPlus,
  },
  {
    id: 'add_beds',
    label: 'Add hospital beds',
    description: 'Unavailable: no bed counts or occupancy fields in workbook.',
    supported: false,
    icon: BedDouble,
  },
]

export default function ScenarioPlanning() {
  const { showToast } = useToast()
  const { reloadTick } = useBackendContext()
  const [searchParams] = useSearchParams()
  const lguParam = searchParams.get('lgu') ?? searchParams.get('community')

  const communitiesQuery = useApiQuery((signal) => fetchCommunities({}, signal), [reloadTick])
  const facilitiesQuery = useApiQuery((signal) => fetchFacilities({}, signal), [reloadTick])

  const lgus = communitiesQuery.data?.rows ?? []
  const allFacilities = facilitiesQuery.data?.rows ?? []

  const [selectedLguId, setSelectedLguId] = useState<string>(lguParam ?? '')
  const [intervention, setIntervention] = useState<ScenarioIntervention>('add_facility')
  const [count, setCount] = useState<number>(1)
  const [benchmark, setBenchmark] = useState<number>(100_000)

  const [result, setResult] = useState<ScenarioResponse | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)

  useEffect(() => {
    if (lguParam) setSelectedLguId(lguParam)
  }, [lguParam])

  const activeLguId = useMemo(() => {
    if (selectedLguId && lgus.some((item) => item.id === selectedLguId)) {
      return selectedLguId
    }
    return lgus[0]?.id ?? ''
  }, [selectedLguId, lgus])

  const activeLgu = lgus.find((item) => item.id === activeLguId)
  const lguFacilities = useMemo(
    () => allFacilities.filter((facility) => facility.lgu_id === activeLguId),
    [allFacilities, activeLguId],
  )

  useEffect(() => {
    if (!activeLguId) return
    const controller = new AbortController()
    setIsRunning(true)
    setRunError(null)
    compareScenario(
      {
        lgu_id: activeLguId,
        intervention,
        count,
        population_per_facility_benchmark: benchmark,
      },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) return
        setResult(response)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        const message =
          err instanceof Error ? err.message : 'Unable to evaluate scenario.'
        setRunError(message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsRunning(false)
      })
    return () => controller.abort()
  }, [activeLguId, intervention, count, benchmark, reloadTick])

  if (communitiesQuery.isLoading && lgus.length === 0) {
    return <PageSkeleton />
  }

  if (communitiesQuery.status === 'error' || lgus.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Investment simulation"
          title="Scenario planning"
          description="Compare hypothetical public hospital counts against the Bulacan Excel workbook baseline."
        />
        <BackendOfflineState message={communitiesQuery.error} onRetry={communitiesQuery.refetch} />
      </div>
    )
  }

  async function handleRunScenario(event: React.FormEvent) {
    event.preventDefault()
    if (!activeLguId) return
    setIsRunning(true)
    setRunError(null)
    try {
      const response = await compareScenario({
        lgu_id: activeLguId,
        intervention,
        count,
        population_per_facility_benchmark: benchmark,
      })
      setResult(response)
      showToast(
        response.supported
          ? 'Scenario recalculated against the workbook baseline.'
          : 'Intervention is unsupported by the current workbook; baseline returned.',
        'info',
      )
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Scenario failed.'
      setRunError(message)
      showToast(message, 'error')
    } finally {
      setIsRunning(false)
    }
  }

  function handleReset() {
    setIntervention('add_facility')
    setCount(1)
    setBenchmark(100_000)
    if (lgus[0]) setSelectedLguId(lgus[0].id)
    showToast('Scenario parameters reset.', 'info')
  }

  const maxRemovable = activeLgu?.public_hospital_count ?? 0
  const delta = result?.delta
  const baseline = result?.baseline
  const proposed = result?.proposed

  const scoreChartData =
    baseline && proposed
      ? [
          {
            name: 'Baseline',
            score: baseline.priority_score,
            gap: baseline.facility_gap,
            color: chartColors.slate,
          },
          {
            name: 'Proposed',
            score: proposed.priority_score,
            gap: proposed.facility_gap,
            color: chartColors.teal,
          },
        ]
      : []

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Investment simulation"
        title="Scenario planning"
        description="Simulate adding or removing public hospital counts relative to the Bulacan Excel workbook baseline. Simulated values are clearly separated and never modify the workbook."
        actions={
          <>
            <Link to="/priority-ranking" className={buttonStyles({ variant: 'secondary' })}>
              <ListOrdered className="size-4" aria-hidden="true" />
              Review ranking
            </Link>
            <Link to="/reports" className={buttonStyles({ variant: 'primary' })}>
              <Calculator className="size-4" aria-hidden="true" />
              Report workspace
            </Link>
          </>
        }
      />

      <DataNotice tone="warning" title="Hypothetical simulation — source workbook unchanged">
        The backend supports adding or removing public hospital counts only. Expanding existing
        facilities, adding personnel, and adding beds return explicit unsupported statuses because
        capacity, workforce, and bed columns do not exist in the workbook.
      </DataNotice>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="self-start xl:sticky xl:top-20 xl:col-span-4">
          <CardHeader
            title="Scenario setup"
            description="Select an LGU, intervention, and planning benchmark."
            action={
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold text-body transition hover:bg-soft hover:text-ink"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                Reset
              </button>
            }
          />
          <form onSubmit={handleRunScenario} className="space-y-4 p-4">
            <label className="block">
              <span className="field-label">City / Municipality</span>
              <select
                value={activeLguId}
                onChange={(event) => setSelectedLguId(event.target.value)}
                className="field-control h-9 text-xs"
              >
                {lgus.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({formatNumber(item.population)} · {item.public_hospital_count} hosp.)
                  </option>
                ))}
              </select>
            </label>

            <fieldset>
              <legend className="field-label">Intervention</legend>
              <div className="space-y-1.5">
                {INTERVENTION_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const selected = intervention === option.id
                  return (
                    <label
                      key={option.id}
                      className={clsx(
                        'flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition',
                        selected
                          ? 'border-brand bg-brand-soft/50'
                          : 'border-line bg-surface hover:bg-soft',
                      )}
                    >
                      <input
                        type="radio"
                        name="intervention"
                        value={option.id}
                        checked={selected}
                        onChange={() => setIntervention(option.id)}
                        className="sr-only"
                      />
                      <Icon
                        className={clsx(
                          'mt-0.5 size-4 shrink-0',
                          selected ? 'text-brand' : 'text-body',
                        )}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink">{option.label}</span>
                          <Badge tone={option.supported ? 'teal' : 'warning'}>
                            {option.supported ? 'Supported' : 'Missing data'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[10px] leading-4 text-body">
                          {option.description}
                        </p>
                      </div>
                    </label>
                  )
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="field-label">Hospital count</span>
                <input
                  type="number"
                  min={1}
                  max={intervention === 'remove_facility' ? Math.max(1, maxRemovable) : 20}
                  value={count}
                  onChange={(event) =>
                    setCount(Math.max(1, Math.min(20, Number(event.target.value) || 1)))
                  }
                  className="field-control h-9 text-xs"
                />
              </label>

              <label className="block">
                <span className="field-label">Benchmark</span>
                <select
                  value={benchmark}
                  onChange={(event) => setBenchmark(Number(event.target.value))}
                  className="field-control h-9 text-xs"
                >
                  {BENCHMARK_OPTIONS.map((value) => (
                    <option key={value} value={value}>
                      {formatNumber(value)} / hosp.
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {intervention === 'remove_facility' && count > maxRemovable ? (
              <p className="text-[11px] text-[#B91C1C]">
                {activeLgu?.name} has only {maxRemovable} listed public hospital(s).
              </p>
            ) : null}

            <Button type="submit" variant="primary" className="w-full" disabled={isRunning}>
              <GitCompareArrows className="size-4" aria-hidden="true" />
              {isRunning ? 'Evaluating…' : 'Compare against baseline'}
            </Button>
          </form>
        </Card>

        <div className="space-y-4 xl:col-span-8">
          {runError ? (
            <Card className="border-[#FECACA] bg-[#FEF2F2] p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-ink">Scenario rejected by backend</p>
                  <p className="mt-1 text-xs text-body">{runError}</p>
                </div>
              </div>
            </Card>
          ) : null}

          {result && !result.supported ? (
            <Card className="border-[#FED7AA] bg-[#FFFBEB]/70 p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-[#B45309]" aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-ink">
                      Intervention unsupported by workbook data
                    </h2>
                    <Badge tone="warning">supported: false</Badge>
                  </div>
                  <p className="text-xs leading-5 text-body">{result.reason}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {result.missing_fields.map((field) => (
                      <Badge key={field} tone="outline">
                        Missing: {field}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          ) : null}

          {result && baseline ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Public hospitals"
                  value={
                    proposed
                      ? `${baseline.public_hospital_count} → ${proposed.public_hospital_count}`
                      : `${baseline.public_hospital_count}`
                  }
                  icon={Building2}
                  supporting={
                    delta
                      ? `${delta.public_hospital_count >= 0 ? '+' : ''}${delta.public_hospital_count} hypothetical hospital(s).`
                      : 'Baseline count from workbook.'
                  }
                  tone="brand"
                />
                <StatCard
                  label="Residents / hospital"
                  value={
                    proposed
                      ? proposed.population_per_public_hospital !== null
                        ? formatNumber(proposed.population_per_public_hospital)
                        : '—'
                      : baseline.population_per_public_hospital !== null
                        ? formatNumber(baseline.population_per_public_hospital)
                        : '—'
                  }
                  icon={Users}
                  supporting={
                    delta && delta.population_per_public_hospital !== null
                      ? `${delta.population_per_public_hospital >= 0 ? '+' : ''}${formatNumber(delta.population_per_public_hospital)} vs baseline (${baseline.population_per_public_hospital ? formatNumber(baseline.population_per_public_hospital) : '—'}).`
                      : `Baseline: ${baseline.population_per_public_hospital ? formatNumber(baseline.population_per_public_hospital) : '—'} residents/hospital.`
                  }
                  tone="teal"
                />
                <StatCard
                  label="Facility gap"
                  value={
                    proposed
                      ? `${baseline.facility_gap} → ${proposed.facility_gap}`
                      : `${baseline.facility_gap}`
                  }
                  icon={Target}
                  supporting={`Of ${baseline.required_facilities} required at ${formatNumber(benchmark)} benchmark.`}
                  tone={proposed && proposed.facility_gap < baseline.facility_gap ? 'teal' : 'warning'}
                />
                <StatCard
                  label="Priority score & rank"
                  value={
                    proposed
                      ? `${proposed.priority_score.toFixed(1)} (#${proposed.rank})`
                      : `${baseline.priority_score.toFixed(1)} (#${baseline.rank})`
                  }
                  icon={Activity}
                  supporting={
                    delta
                      ? `Baseline ${baseline.priority_score.toFixed(1)} (#${baseline.rank}) · rank change ${delta.rank_change >= 0 ? '+' : ''}${delta.rank_change}.`
                      : `Baseline classification: ${baseline.priority_classification}.`
                  }
                  tone="brand"
                />
              </div>

              {result.supported && proposed && result.province ? (
                <div className="grid gap-4 lg:grid-cols-12">
                  <Card className="lg:col-span-6">
                    <CardHeader
                      title="Baseline vs. proposed priority score"
                      description={`${result.affected_lgu.name} relative priority score (0–100)`}
                      action={<PriorityBadge classification={proposed.priority_classification} />}
                    />
                    <div className="px-5 py-5">
                      <div className="h-[210px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={scoreChartData} margin={{ top: 18, right: 12, bottom: 0, left: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                            <XAxis
                              dataKey="name"
                              axisLine={false}
                              tickLine={false}
                              tick={{ ...axisTickStyle, fontWeight: 600 }}
                            />
                            <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={axisTickStyle} width={36} />
                            <Tooltip
                              contentStyle={tooltipStyle}
                              labelStyle={tooltipLabelStyle}
                              itemStyle={tooltipItemStyle}
                              formatter={(value) => [`${Number(value).toFixed(1)} / 100`, 'Priority score']}
                            />
                            <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={54}>
                              {scoreChartData.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                              ))}
                              <LabelList
                                dataKey="score"
                                position="top"
                                fill="#0F172A"
                                fontSize={12}
                                fontWeight={600}
                                formatter={(value) => Number(value).toFixed(1)}
                              />
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </Card>

                  <Card className="lg:col-span-6">
                    <CardHeader
                      title="Province-wide simulated impact"
                      description="Aggregated across all 14 Bulacan LGUs in the workbook"
                      action={<Badge tone="teal">Simulated</Badge>}
                    />
                    <div className="space-y-3 p-5">
                      <div className="flex items-center justify-between rounded-lg border border-line-soft bg-soft/40 px-3.5 py-2.5 text-xs">
                        <span className="text-body">Total public hospitals</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {result.province.public_hospital_count}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-line-soft bg-soft/40 px-3.5 py-2.5 text-xs">
                        <span className="text-body">Total estimated facility gap</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {result.province.total_facility_gap} of {result.province.total_required_facilities} required
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-line-soft bg-soft/40 px-3.5 py-2.5 text-xs">
                        <span className="text-body">Province residents / hospital</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {result.province.population_per_public_hospital
                            ? formatNumber(result.province.population_per_public_hospital)
                            : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-line-soft bg-soft/40 px-3.5 py-2.5 text-xs">
                        <span className="text-body">Public hospitals per 10,000</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {result.province.public_hospitals_per_10k.toFixed(3)}
                        </span>
                      </div>
                    </div>
                  </Card>
                </div>
              ) : null}

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-body">
                    Existing public hospitals in {result.affected_lgu.name}
                  </h3>
                  {lguFacilities.length === 0 ? (
                    <p className="mt-2 text-xs text-body">
                      No public hospitals linked to this LGU in the workbook.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {lguFacilities.map((facility) => (
                        <li
                          key={facility.id}
                          className="rounded-lg border border-line-soft bg-soft/40 px-3 py-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-ink">{facility.name}</p>
                            {facility.is_24_7 ? <Badge tone="teal">24/7</Badge> : null}
                          </div>
                          <p className="mt-0.5 text-[11px] text-body">
                            {facility.classification} · {formatOwnershipLabel(facility.ownership_level)}
                          </p>
                          {facility.address ? (
                            <p className="mt-0.5 text-[10px] text-slate-500">{facility.address}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card className="p-5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-body">
                    Scenario assumptions & limitations
                  </h3>
                  <div className="mt-3 space-y-3 text-xs leading-5 text-body">
                    <div>
                      <p className="font-semibold text-ink">Assumptions</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4">
                        {result.assumptions.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-ink">Limitations</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4">
                        {result.limitations.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-t border-line-soft pt-3">
                    <ArrowRight className="size-3.5 text-brand" aria-hidden="true" />
                    <Link
                      to="/gap-analysis"
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      Compare against all 14 LGUs in Gap Analysis
                    </Link>
                  </div>
                </Card>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
