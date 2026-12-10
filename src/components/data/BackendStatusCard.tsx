import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  RotateCw,
  ServerOff,
  ShieldAlert,
} from 'lucide-react'
import { useBackendContext } from '../../context/BackendContext'
import { Card, CardHeader } from '../common/Card'
import { Badge } from '../common/Badge'
import { Button } from '../common/Button'
import { useToast } from '../common/ToastProvider'
import {
  API_BASE_URL,
  backendDocsUrl,
  fetchBackendSummary,
  fetchBackendValidation,
  type BackendMeta,
  type BackendValidationReport,
} from '../../services/healthgapApi'
import { formatDateNumeric, formatNumber } from '../../utils/format'

type BackendState =
  | { status: 'loading' }
  | { status: 'online'; summary: BackendMeta; validation: BackendValidationReport | null }
  | { status: 'offline'; message: string }

export function BackendStatusCard() {
  const { showToast } = useToast()
  const { reloadTick, reloadWorkbook, isReloading } = useBackendContext()
  const [localRefreshKey, setLocalRefreshKey] = useState(0)
  const [state, setState] = useState<BackendState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })

    Promise.allSettled([
      fetchBackendSummary(controller.signal),
      fetchBackendValidation(controller.signal),
    ]).then(([summaryResult, validationResult]) => {
      if (controller.signal.aborted) return
      if (summaryResult.status === 'rejected') {
        const reason =
          summaryResult.reason instanceof Error
            ? summaryResult.reason.message
            : 'The local backend did not respond.'
        setState({ status: 'offline', message: reason })
        return
      }
      setState({
        status: 'online',
        summary: summaryResult.value,
        validation: validationResult.status === 'fulfilled' ? validationResult.value : null,
      })
    })

    return () => controller.abort()
  }, [localRefreshKey, reloadTick])

  async function handleReloadWorkbook() {
    const result = await reloadWorkbook()
    if (!result) {
      showToast('Could not reload the workbook from the FastAPI backend.', 'error')
      return
    }
    showToast(
      result.changed
        ? 'Workbook changes detected and reloaded across the app.'
        : 'Workbook re-read; file hash unchanged.',
      result.changed ? 'success' : 'info',
    )
  }

  const badge =
    state.status === 'online' ? (
      <Badge tone="success" dot>
        Connected
      </Badge>
    ) : state.status === 'offline' ? (
      <Badge tone="danger" dot>
        Offline
      </Badge>
    ) : (
      <Badge tone="neutral" dot>
        Checking
      </Badge>
    )

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Bulacan workbook backend"
        description="Local FastAPI + Pandas service reading the public hospital and LGU population workbook."
        icon={<FileSpreadsheet className="size-4" aria-hidden="true" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {badge}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleReloadWorkbook()}
              disabled={state.status !== 'online' || isReloading}
              aria-label="Reload Excel workbook"
            >
              <RotateCw className={isReloading ? 'size-3.5 animate-spin' : 'size-3.5'} aria-hidden="true" />
              Reload workbook
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocalRefreshKey((value) => value + 1)}
              disabled={state.status === 'loading'}
              aria-label="Refresh backend status"
            >
              <RefreshCw
                className={state.status === 'loading' ? 'size-3.5 animate-spin' : 'size-3.5'}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>
        }
      />

      {state.status === 'loading' ? (
        <div className="flex items-center gap-2.5 px-5 py-6 text-xs text-body">
          <RefreshCw className="size-4 animate-spin text-brand" aria-hidden="true" />
          Connecting to {API_BASE_URL}…
        </div>
      ) : state.status === 'offline' ? (
        <div className="px-5 py-5">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
              <ServerOff className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Backend not reachable</p>
              <p className="mt-1 text-xs leading-5 text-body">
                {state.message} Start the FastAPI service on <code className="font-mono">{API_BASE_URL}</code> to
                load the Bulacan workbook.
              </p>
              <p className="mt-2 rounded-md border border-line-soft bg-soft/60 px-2.5 py-2 font-mono text-[10px] text-body">
                cd backend; uv run uvicorn app.main:app --reload --port 8000
              </p>
            </div>
          </div>
        </div>
      ) : (
        <ConnectedBackend summary={state.summary} validation={state.validation} />
      )}
    </Card>
  )
}

function ConnectedBackend({
  summary,
  validation,
}: {
  summary: BackendMeta
  validation: BackendValidationReport | null
}) {
  const dataset = summary.dataset
  const unavailable = Object.entries(summary.capabilities).filter(([, value]) => !value.available)
  const warningCount = validation?.summary.warnings
  const errorCount = validation?.summary.errors

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-4 text-teal" aria-hidden="true" />
          <p className="text-xs font-semibold text-ink">{dataset.source_title ?? dataset.file_name}</p>
        </div>
        <a
          href={backendDocsUrl()}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand hover:underline"
        >
          API documentation
          <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      </div>
      <p className="mt-1 text-[10px] leading-4 text-body">
        {dataset.source_note ?? 'Source note not provided in the workbook.'} · workbook loaded{' '}
        {formatDateNumeric(new Date(dataset.loaded_at))} · SHA-256 {dataset.sha256.slice(0, 12)}…
      </p>

      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <BackendStat label="Represented LGUs" value={formatNumber(dataset.lgu_count)} />
        <BackendStat
          label="Public hospitals"
          value={formatNumber(dataset.public_hospital_count)}
        />
        <BackendStat label="Covered population" value={formatNumber(dataset.total_population)} />
      </dl>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {dataset.worksheets.map((sheet) => (
          <Badge key={sheet} tone="outline">
            <Database className="size-3" aria-hidden="true" />
            {sheet}
          </Badge>
        ))}
        {unavailable.slice(0, 4).map(([key]) => (
          <Badge key={key} tone="warning">
            {capabilityLabel(key)} unavailable
          </Badge>
        ))}
        {unavailable.length > 4 ? (
          <Badge tone="outline">+{unavailable.length - 4} more gaps</Badge>
        ) : null}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <ValidationCount label="Errors" value={errorCount ?? 0} tone="danger" />
        <ValidationCount label="Warnings" value={warningCount ?? 0} tone="warning" />
        <ValidationCount
          label="Info notes"
          value={validation?.summary.information ?? 0}
          tone="neutral"
        />
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-md border border-[#FDBA74]/50 bg-[#FFF7ED] px-3 py-2.5">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-[#C2410C]" aria-hidden="true" />
        <p className="text-[10px] leading-4 text-[#9A3412]">
          All analytical screens now read from this LGU-level public-hospital API. Hospital
          coordinates come from the supplemental spatial dataset; missing fields (barangays,
          official boundaries, beds, workforce, services, and travel times) remain explicitly
          disabled rather than estimated.
        </p>
      </div>

      {validation ? (
        <div className="mt-3 flex items-start gap-2">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <p className="text-[10px] leading-4 text-body">
            Validation covers {validation.sheets.length} worksheets, including{' '}
            {validation.summary.missing_values} missing cells and{' '}
            {validation.summary.duplicate_records} duplicate records.
          </p>
        </div>
      ) : null}
    </div>
  )
}

function BackendStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line-soft bg-soft/40 px-3 py-2.5">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-semibold leading-none tracking-tight text-ink tabular-nums">
        {value}
      </dd>
    </div>
  )
}

function ValidationCount({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'danger' | 'warning' | 'neutral'
}) {
  const toneClass =
    tone === 'danger'
      ? 'text-[#B91C1C]'
      : tone === 'warning'
        ? 'text-[#C2410C]'
        : 'text-body'
  return (
    <div className="flex items-center justify-between rounded-md border border-line-soft px-2.5 py-2">
      <span className="text-[10px] font-medium text-body">{label}</span>
      <span className={`text-xs font-semibold tabular-nums ${toneClass}`}>{value}</span>
    </div>
  )
}

function capabilityLabel(key: string): string {
  const labels: Record<string, string> = {
    geographic_coordinates: 'Map coordinates',
    barangay_level: 'Barangay data',
    facility_services: 'Services',
    facility_capacity: 'Capacity',
    beds: 'Beds',
    workforce: 'Workforce',
    travel_time: 'Travel time',
    scenario_expand_existing: 'Expansion scenarios',
    scenario_add_personnel: 'Staff scenarios',
    scenario_add_beds: 'Bed scenarios',
  }
  return labels[key] ?? key.replaceAll('_', ' ')
}
