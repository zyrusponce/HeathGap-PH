import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Building2,
  CalendarDays,
  Check,
  Download,
  Eye,
  GitCompareArrows,
  Info,
  ListOrdered,
  Map as MapIcon,
  Printer,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import clsx from 'clsx'
import { useBackendContext } from '../context/BackendContext'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchCommunities, type BackendPriorityClass } from '../services/healthgapApi'
import type { ReportContent, ReportPeriod, ReportType } from '../types/report'
import {
  buildBackendReportContent,
  reportMeta,
  reportTypeOptions,
  type BackendReportRequest,
} from '../utils/backendReportContent'
import { formatNumber } from '../utils/format'
import { exportReportPdf } from '../utils/reportPdf'
import { PageHeader } from '../components/common/PageHeader'
import { Card, CardHeader } from '../components/common/Card'
import { DataNotice } from '../components/common/DataNotice'
import { Badge } from '../components/common/Badge'
import { Button } from '../components/common/Button'
import { ErrorState, PageSkeleton } from '../components/common/StateViews'
import { ReportMiniChart } from '../components/charts/ReportMiniChart'
import { PriorityBadge } from '../components/common/PriorityBadge'
import { useToast } from '../components/common/ToastProvider'
import { BrandMark } from '../components/layout/BrandMark'
import { BackendOfflineState } from '../components/data/BackendOfflineState'

const reportIcons: Record<ReportType, LucideIcon> = {
  gap: Activity,
  facilities: Building2,
  rankings: ListOrdered,
  geographic: MapIcon,
  scenario: GitCompareArrows,
}

const reportShortLabels: Record<ReportType, string> = {
  gap: 'Gap assessment',
  facilities: 'Hospital directory',
  rankings: 'Priority rankings',
  geographic: 'Geographic scope',
  scenario: 'Scenario comparison',
}

const periodOptions: ReportPeriod[] = ['CY 2025', 'H1 2026', 'Q3 2026']
const benchmarkOptions = [50_000, 75_000, 100_000, 150_000, 200_000]

function requestsMatch(a: BackendReportRequest, b: BackendReportRequest): boolean {
  if (
    a.type !== b.type ||
    a.area !== b.area ||
    a.period !== b.period ||
    a.benchmark !== b.benchmark
  ) {
    return false
  }
  if (a.area === 'lgu' && a.lguId !== b.lguId) return false
  return true
}

export default function Reports() {
  const { showToast } = useToast()
  const { reloadTick } = useBackendContext()
  const previewRef = useRef<HTMLDivElement>(null)

  const communitiesQuery = useApiQuery((signal) => fetchCommunities({}, signal), [reloadTick])
  const lgus = communitiesQuery.data?.rows ?? []

  const [request, setRequest] = useState<BackendReportRequest>({
    type: 'gap',
    area: 'province',
    lguId: '',
    period: 'CY 2025',
    benchmark: 100_000,
  })
  const [generatedRequest, setGeneratedRequest] = useState<BackendReportRequest | null>(null)
  const [content, setContent] = useState<ReportContent | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (lgus.length === 0) return
    setRequest((current) =>
      current.lguId && lgus.some((item) => item.id === current.lguId)
        ? current
        : { ...current, lguId: lgus[0].id },
    )
  }, [lgus])

  useEffect(() => {
    if (lgus.length === 0) return
    const controller = new AbortController()
    const initialReq: BackendReportRequest = {
      type: request.type,
      area: request.area,
      lguId: request.lguId || lgus[0].id,
      period: request.period,
      benchmark: request.benchmark,
    }
    setIsGenerating(true)
    setError(null)
    buildBackendReportContent(initialReq, controller.signal)
      .then((nextContent) => {
        if (controller.signal.aborted) return
        setContent(nextContent)
        setGeneratedRequest(initialReq)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Unable to compile report.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsGenerating(false)
      })
    return () => controller.abort()
    // Compile initial report once LGUs load or workbook reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lgus.length, reloadTick])

  if (communitiesQuery.isLoading && lgus.length === 0) {
    return <PageSkeleton />
  }

  if (communitiesQuery.status === 'error' || lgus.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Decision briefing"
          title="Reports"
          description="Generate a briefing directly from the Bulacan workbook backend and export a PDF."
        />
        <BackendOfflineState message={communitiesQuery.error} onRetry={communitiesQuery.refetch} />
      </div>
    )
  }

  const effectiveLguId =
    request.lguId && lgus.some((item) => item.id === request.lguId)
      ? request.lguId
      : lgus[0].id

  const currentRequest: BackendReportRequest = { ...request, lguId: effectiveLguId }
  const isDirty = generatedRequest ? !requestsMatch(currentRequest, generatedRequest) : true
  const activeType = reportMeta[currentRequest.type]

  function updateRequest(patch: Partial<BackendReportRequest>) {
    setRequest((current) => ({ ...current, ...patch }))
  }

  async function generateReport(nextRequest: BackendReportRequest = currentRequest) {
    setIsGenerating(true)
    setError(null)
    try {
      const nextContent = await buildBackendReportContent(nextRequest)
      setContent(nextContent)
      setGeneratedRequest(nextRequest)
      showToast('Briefing generated from the live Bulacan workbook API.', 'success')
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'The report could not be generated from the backend.'
      setError(message)
      showToast('Report generation failed. Check backend connectivity.', 'error')
    } finally {
      setIsGenerating(false)
    }
  }

  function handleExport() {
    if (!content) return
    try {
      exportReportPdf(content)
      showToast('PDF export started using Bulacan workbook metrics.', 'success')
    } catch {
      showToast('PDF export failed in this browser. Try print preview.', 'error')
    }
  }

  function handlePrint() {
    if (!content) return
    window.print()
  }

  function scrollToPreview() {
    previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-5 print:space-y-0">
      <PageHeader
        className="print-hidden"
        eyebrow="Decision briefing"
        title="Reports"
        description="Assemble a decision briefing directly from the Bulacan workbook API, inspect the document preview, and export a PDF."
        actions={
          <>
            <Button variant="secondary" onClick={handlePrint} disabled={!content}>
              <Printer className="size-4" aria-hidden="true" />
              Print preview
            </Button>
            <Button onClick={handleExport} disabled={!content}>
              <Download className="size-4" aria-hidden="true" />
              Export PDF
            </Button>
          </>
        }
      />

      <DataNotice tone="info" title="Workbook-backed decision briefing" className="print-hidden">
        Reports pull live calculations from the FastAPI backend reading{' '}
        <code className="font-mono text-[11px]">Bulacan_Public_Hospitals_and_Population.xlsx</code>.
        Verify figures against official PSA, DOH, and LGU records before policy or budget decisions.
      </DataNotice>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 print:block">
        <Card className="print-hidden min-w-0 self-start xl:sticky xl:top-20 xl:col-span-4 xl:max-h-[calc(100vh-6.5rem)] xl:overflow-y-auto">
          <CardHeader
            title="Report setup"
            description="Choose the analysis, LGU scope, and planning benchmark."
            action={
              isDirty ? (
                <Badge tone="warning" dot>
                  Draft changed
                </Badge>
              ) : (
                <Badge tone="teal" dot>
                  Up to date
                </Badge>
              )
            }
          />

          <div className="space-y-4 p-4">
            <fieldset>
              <legend className="field-label">Report type</legend>
              <div className="grid grid-cols-2 gap-2">
                {reportTypeOptions.map((option) => {
                  const Icon = reportIcons[option.type]
                  const active = currentRequest.type === option.type
                  return (
                    <label
                      key={option.type}
                      className={clsx(
                        'flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2.5 transition focus-within:ring-2 focus-within:ring-brand/25',
                        active
                          ? 'border-brand bg-brand-soft/60'
                          : 'border-line bg-surface hover:bg-soft',
                        option.type === 'scenario' && 'col-span-2',
                      )}
                    >
                      <input
                        type="radio"
                        name="report-type"
                        value={option.type}
                        checked={active}
                        onChange={() => updateRequest({ type: option.type })}
                        className="sr-only"
                      />
                      <span
                        className={clsx(
                          'mt-0.5 grid size-6 shrink-0 place-items-center rounded-md',
                          active ? 'bg-brand text-white' : 'bg-soft text-body',
                        )}
                      >
                        <Icon className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      </span>
                      <span className="text-[11px] font-semibold leading-4 text-ink">
                        {reportShortLabels[option.type]}
                      </span>
                    </label>
                  )
                })}
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-4 text-body">
                <Info className="mt-0.5 size-3 shrink-0 text-slate-400" aria-hidden="true" />
                {activeType.description}
              </p>
            </fieldset>

            <fieldset>
              <legend className="field-label">Geographic scope</legend>
              <div className="grid grid-cols-2 gap-2">
                <label
                  className={clsx(
                    'flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-2 py-2 text-center transition',
                    currentRequest.area === 'province'
                      ? 'border-brand bg-brand-soft/60 text-brand'
                      : 'border-line bg-surface text-body hover:bg-soft',
                  )}
                >
                  <input
                    type="radio"
                    name="report-area"
                    value="province"
                    checked={currentRequest.area === 'province'}
                    onChange={() => updateRequest({ area: 'province' })}
                    className="sr-only"
                  />
                  <MapIcon className="size-4" strokeWidth={1.9} aria-hidden="true" />
                  <span className="text-[10px] font-semibold leading-3">All 14 LGUs</span>
                </label>
                <label
                  className={clsx(
                    'flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-2 py-2 text-center transition',
                    currentRequest.area === 'lgu'
                      ? 'border-brand bg-brand-soft/60 text-brand'
                      : 'border-line bg-surface text-body hover:bg-soft',
                  )}
                >
                  <input
                    type="radio"
                    name="report-area"
                    value="lgu"
                    checked={currentRequest.area === 'lgu'}
                    onChange={() => updateRequest({ area: 'lgu' })}
                    className="sr-only"
                  />
                  <Building2 className="size-4" strokeWidth={1.9} aria-hidden="true" />
                  <span className="text-[10px] font-semibold leading-3">Single LGU</span>
                </label>
              </div>
              <p className="mt-1.5 text-[10px] text-body">
                Barangay-level scoping is unavailable because the workbook contains LGU records only.
              </p>
            </fieldset>

            {currentRequest.area === 'lgu' ? (
              <label className="block">
                <span className="field-label">City / Municipality</span>
                <select
                  className="field-control h-9 text-xs"
                  value={effectiveLguId}
                  onChange={(event) => updateRequest({ lguId: event.target.value })}
                >
                  {lgus.map((lgu) => (
                    <option key={lgu.id} value={lgu.id}>
                      {lgu.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="field-label">Benchmark</span>
                <select
                  className="field-control h-9 text-xs"
                  value={currentRequest.benchmark}
                  onChange={(event) => updateRequest({ benchmark: Number(event.target.value) })}
                >
                  {benchmarkOptions.map((val) => (
                    <option key={val} value={val}>
                      {formatNumber(val)} / hosp.
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="field-label">Reporting label</span>
                <div className="relative">
                  <CalendarDays
                    className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <select
                    className="field-control h-9 pl-8 text-xs"
                    value={currentRequest.period}
                    onChange={(event) =>
                      updateRequest({ period: event.target.value as ReportPeriod })
                    }
                  >
                    {periodOptions.map((period) => (
                      <option key={period} value={period}>
                        {period}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            </div>

            <Button
              className="w-full"
              loading={isGenerating}
              onClick={() => void generateReport()}
            >
              {!isGenerating ? <RefreshCw className="size-4" aria-hidden="true" /> : null}
              {isDirty ? 'Regenerate report' : 'Refresh report'}
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              onClick={scrollToPreview}
              disabled={!content}
            >
              <Eye className="size-4" aria-hidden="true" />
              Preview report
            </Button>
          </div>
        </Card>

        <div ref={previewRef} className="min-w-0 space-y-4 xl:col-span-8 print:space-y-0">
          {error ? (
            <ErrorState
              title="Report generation failed"
              description={error}
              onRetry={() => void generateReport()}
            />
          ) : null}

          {content ? (
            <Card className="relative overflow-hidden print:border-0 print:shadow-none">
              <div className="print-hidden flex flex-wrap items-center justify-between gap-2 border-b border-line-soft bg-soft/50 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Eye className="size-4 text-brand" aria-hidden="true" />
                  <span className="text-xs font-semibold text-ink">Report preview</span>
                  {generatedRequest ? (
                    <Badge tone="outline">{reportMeta[generatedRequest.type].title}</Badge>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isDirty ? (
                    <Badge tone="warning" dot>
                      Preview is behind the draft
                    </Badge>
                  ) : null}
                  <Badge tone="teal">Excel workbook data</Badge>
                </div>
              </div>

              {isGenerating ? (
                <div
                  className="absolute inset-0 z-10 grid place-items-center bg-surface/80 backdrop-blur-[1px]"
                  aria-live="polite"
                >
                  <div className="flex flex-col items-center gap-2 text-center">
                    <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand">
                      <RefreshCw className="size-5 animate-spin" aria-hidden="true" />
                    </span>
                    <p className="text-xs font-semibold text-ink">Compiling report…</p>
                    <p className="text-[10px] text-body">Querying FastAPI endpoints</p>
                  </div>
                </div>
              ) : null}

              <article className="report-sheet bg-surface">
                <header className="bg-brand px-5 py-4 text-white sm:px-7">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-white px-1.5 py-1">
                        <BrandMark size={22} />
                      </span>
                      <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-teal-100">
                        Bulacan healthcare access decision support
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold">{content.title}</p>
                      <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.12em] text-teal-100">
                        Workbook-backed briefing
                      </p>
                    </div>
                  </div>
                </header>
                <div className="h-1 bg-teal" aria-hidden="true" />

                <div className="border-b border-line-soft px-5 py-5 sm:px-7">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brand">
                    {content.subtitle}
                  </p>
                  <h2 className="mt-1.5 text-xl font-semibold leading-tight tracking-tight text-ink sm:text-2xl">
                    {content.title}
                  </h2>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-body">
                    <span>
                      <span className="font-semibold text-ink">Scope:</span> {content.scopeLabel}
                    </span>
                    <span>
                      <span className="font-semibold text-ink">Generated:</span>{' '}
                      {content.generatedAt}
                    </span>
                    <Badge tone="brand">Excel workbook source</Badge>
                  </div>
                </div>

                <div className="space-y-6 px-5 py-5 sm:px-7">
                  <ReportSection title="Executive summary">
                    <p className="text-[13px] leading-6 text-body">{content.executiveSummary}</p>
                  </ReportSection>

                  <ReportSection title="Key indicators">
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      {content.kpis.map((kpi) => (
                        <div
                          key={kpi.label}
                          className="rounded-lg border border-line-soft bg-soft/50 px-3 py-3"
                        >
                          <p className="text-[9px] font-semibold uppercase leading-4 tracking-[0.08em] text-body">
                            {kpi.label}
                          </p>
                          <p className="mt-1.5 text-xl font-semibold tracking-tight text-ink tabular-nums">
                            {kpi.value}
                          </p>
                          <p className="mt-1 text-[10px] leading-4 text-body">{kpi.note}</p>
                        </div>
                      ))}
                    </div>
                  </ReportSection>

                  <ReportSection title={content.chart.title}>
                    {content.chart.data.length > 0 ? (
                      <div className="rounded-lg border border-line-soft px-3 py-3">
                        <ReportMiniChart data={content.chart.data} unit={content.chart.unit} />
                      </div>
                    ) : (
                      <p className="rounded-lg border border-dashed border-line bg-soft/40 px-4 py-6 text-center text-xs text-body">
                        No chart data is available for this scope.
                      </p>
                    )}
                  </ReportSection>

                  <ReportSection title={content.tableTitle}>
                    {content.table.length > 0 ? (
                      <div className="overflow-x-auto rounded-lg border border-line-soft">
                        <table className="data-table min-w-[560px]">
                          <thead>
                            <tr>
                              <th scope="col">LGU / Facility</th>
                              <th scope="col" className="text-right">
                                Population
                              </th>
                              <th scope="col" className="text-right">
                                Hospitals
                              </th>
                              <th scope="col" className="text-right">
                                Ratio / Metric
                              </th>
                              <th scope="col">Priority</th>
                            </tr>
                          </thead>
                          <tbody>
                            {content.table.map((row) => (
                              <tr key={row.label}>
                                <td className="text-xs font-semibold text-ink">{row.label}</td>
                                <td className="text-right text-xs text-body tabular-nums">
                                  {row.population}
                                </td>
                                <td className="text-right text-xs text-body tabular-nums">
                                  {row.facilities}
                                </td>
                                <td className="text-right text-xs text-body tabular-nums">
                                  {row.coverage}
                                </td>
                                <td>
                                  {row.priority === '—' ? (
                                    <span className="text-xs text-body">—</span>
                                  ) : (
                                    <PriorityBadge
                                      classification={row.priority as BackendPriorityClass}
                                    />
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                  </ReportSection>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <ReportSection title="Key findings">
                      <ReportList items={content.findings} tone="teal" />
                    </ReportSection>
                    <ReportSection title="Recommendations">
                      <ReportList items={content.recommendations} tone="brand" />
                    </ReportSection>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <ReportSection title="Data sources">
                      <ReportList items={content.sources} tone="neutral" numbered />
                    </ReportSection>
                    <ReportSection title="Limitations">
                      <ReportList items={content.limitations} tone="warning" />
                    </ReportSection>
                  </div>

                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#B91C1C]">
                      Scope & verification note
                    </p>
                    <p className="mt-1 text-[10px] leading-4 text-body">
                      This report reflects only the 14 Bulacan LGUs and 15 public hospitals recorded
                      in the workbook. Verify population counts, facility directories, and any
                      planning benchmark against official PSA, DOH, and LGU sources before acting.
                    </p>
                  </div>
                </div>

                <footer className="border-t border-line-soft px-5 py-3 text-[9px] leading-4 text-body sm:px-7">
                  HealthGap PH · Bulacan DSS prototype · Excel workbook source
                </footer>
              </article>
            </Card>
          ) : null}

          <p className="print-hidden flex items-start gap-1.5 text-[10px] leading-4 text-body">
            <Check className="mt-0.5 size-3 shrink-0 text-teal" aria-hidden="true" />
            PDF export renders the same content using jsPDF. Print preview follows your browser's
            print dialog.
          </p>
        </div>
      </div>
    </div>
  )
}

function ReportSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-body">
        <span className="h-3 w-0.5 rounded-full bg-brand" aria-hidden="true" />
        {title}
      </h3>
      <div className="mt-2.5">{children}</div>
    </section>
  )
}

function ReportList({
  items,
  tone,
  numbered = false,
}: {
  items: string[]
  tone: 'teal' | 'brand' | 'warning' | 'neutral'
  numbered?: boolean
}) {
  const dotClass = {
    teal: 'bg-teal',
    brand: 'bg-brand',
    warning: 'bg-[#C2410C]',
    neutral: 'bg-slate-400',
  }[tone]

  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={`${index}-${item}`} className="flex items-start gap-2 text-[11px] leading-5 text-body">
          {numbered ? (
            <span className="mt-0.5 w-3 shrink-0 text-right font-mono text-[9px] font-semibold text-slate-400">
              {index + 1}
            </span>
          ) : (
            <span
              className={clsx('mt-1.5 size-1.5 shrink-0 rounded-full', dotClass)}
              aria-hidden="true"
            />
          )}
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}
