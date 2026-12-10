import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Database,
  FileText,
  Info,
  MapPin,
  Menu,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { useBackendContext } from '../../context/BackendContext'
import { getNavigationItem } from '../../routes/navigation'
import { buildBackendInsights } from '../../utils/backendInsights'
import { formatDateLong, formatNumber } from '../../utils/format'
import type { InsightSeverity } from '../../utils/insights'
import { useDismissable } from '../../hooks/useDismissable'
import { Badge } from '../common/Badge'

const severityDot: Record<InsightSeverity, string> = {
  critical: 'bg-[#B91C1C]',
  warning: 'bg-[#C2410C]',
  info: 'bg-brand',
  positive: 'bg-[#15803D]',
}

interface TopbarProps {
  onOpenMobileNav: () => void
}

export function Topbar({ onOpenMobileNav }: TopbarProps) {
  const location = useLocation()
  const currentPage = getNavigationItem(location.pathname)
  const currentDate = new Date()

  return (
    <header className="sticky top-0 z-20 border-b border-line-soft bg-surface print:hidden">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-soft text-body transition hover:bg-soft hover:text-ink lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-[18px]" />
        </button>

        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 text-xs">
            <li className="hidden sm:block">
              <Link
                to="/"
                className="font-medium text-body transition hover:text-brand"
              >
                HealthGap PH
              </Link>
            </li>
            <li className="hidden sm:block" aria-hidden="true">
              <ChevronRight className="size-3 text-slate-400" />
            </li>
            <li className="hidden md:block text-body">{currentPage?.group ?? 'Analysis'}</li>
            <li className="hidden md:block" aria-hidden="true">
              <ChevronRight className="size-3 text-slate-400" />
            </li>
            <li className="truncate text-sm font-semibold text-ink" aria-current="page">
              {currentPage?.label ?? 'Overview'}
            </li>
          </ol>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <time
            dateTime={currentDate.toISOString()}
            className="mr-1 hidden items-center gap-1.5 text-xs text-body xl:flex"
          >
            <CalendarDays className="size-3.5 text-slate-400" aria-hidden="true" />
            {formatDateLong(currentDate)}
          </time>
          <ProvinceMenu />
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </div>
    </header>
  )
}

function ProvinceMenu() {
  const { overview, status } = useBackendContext()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  useDismissable(open, containerRef, () => setOpen(false))
  const dataset = overview?.meta.dataset

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-2 text-xs font-medium text-ink transition hover:bg-soft sm:gap-2 sm:px-2.5"
      >
        <MapPin className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
        <span className="hidden max-w-[160px] truncate sm:inline">Province of Bulacan</span>
        <span className="sm:hidden">Scope</span>
        <ChevronsUpDown className="size-3 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      {open ? (
        <div className="animate-rise absolute right-0 top-full z-40 mt-2 w-[330px] rounded-xl border border-line-soft bg-surface p-2 shadow-pop">
          <div className="px-2 pb-2 pt-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              Geographic scope
            </p>
            <p className="mt-1 text-xs leading-5 text-body">
              Scoped to Bulacan cities and municipalities present in the Excel workbook.
            </p>
          </div>
          <div className="rounded-lg border border-brand/20 bg-brand-soft/70 p-2.5">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-brand text-white">
                <Check className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink">Province of Bulacan</p>
                <p className="mt-0.5 text-[11px] leading-4 text-body">
                  {dataset
                    ? `${dataset.lgu_count} LGUs · ${dataset.public_hospital_count} public hospitals · ${formatNumber(dataset.total_population)} residents`
                    : status === 'error'
                      ? 'FastAPI backend offline — start uvicorn to load workbook.'
                      : 'Loading workbook summary…'}
                </p>
              </div>
              <Badge tone={status === 'ready' ? 'teal' : status === 'error' ? 'danger' : 'neutral'} className="shrink-0">
                {status === 'ready' ? 'Live' : status === 'error' ? 'Offline' : 'Sync'}
              </Badge>
            </div>
          </div>
          <div className="mt-2 space-y-1 px-1">
            <p className="pt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              Unavailable granularity
            </p>
            {[
              { label: 'Barangay-level breakdown', note: 'Not in workbook' },
              { label: 'Official boundary polygons', note: 'Bounding boxes only' },
              { label: 'Travel time & catchment', note: 'No road network' },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] text-slate-400"
              >
                <span>{item.label}</span>
                <span>{item.note}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 border-t border-line-soft px-1 pt-2">
            <Link
              to="/data-sources"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-brand hover:bg-brand-soft"
            >
              Review workbook & validation
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function NotificationMenu() {
  const { overview } = useBackendContext()
  const [open, setOpen] = useState(false)
  const notifications = useMemo(
    () => (overview ? buildBackendInsights(overview) : []),
    [overview],
  )
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())
  const containerRef = useRef<HTMLDivElement>(null)
  useDismissable(open, containerRef, () => setOpen(false))
  const unread = notifications.filter((notification) => !readIds.has(notification.id)).length

  function markAllRead() {
    setReadIds(new Set(notifications.map((notification) => notification.id)))
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        className="relative grid size-9 place-items-center rounded-lg border border-transparent text-body transition hover:bg-soft hover:text-ink"
      >
        <Bell className="size-[18px]" strokeWidth={1.9} />
        {unread > 0 ? (
          <span className="absolute right-1.5 top-1.5 grid size-[15px] place-items-center rounded-full bg-brand text-[9px] font-bold text-white">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="animate-rise absolute right-0 top-full z-40 mt-2 w-[360px] max-w-[calc(100vw-2rem)] rounded-xl border border-line-soft bg-surface shadow-pop">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">Notifications</p>
              <p className="text-[11px] text-body">
                {overview ? `Derived from ${overview.meta.dataset.file_name}` : 'Connect backend to load alerts'}
              </p>
            </div>
            <button
              type="button"
              onClick={markAllRead}
              disabled={unread === 0}
              className="rounded px-1.5 py-1 text-[11px] font-semibold text-brand transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:text-slate-400"
            >
              Mark all read
            </button>
          </div>
          <ul className="max-h-[360px] overflow-y-auto p-1.5">
            {notifications.length === 0 ? (
              <li className="px-3 py-4 text-xs text-body">
                No live notifications yet. Ensure the FastAPI backend is running on port 8000.
              </li>
            ) : (
              notifications.map((notification) => {
                const isRead = readIds.has(notification.id)
                return (
                  <li key={notification.id}>
                    <Link
                      to={notification.href}
                      onClick={() => {
                        setReadIds((current) => new Set(current).add(notification.id))
                        setOpen(false)
                      }}
                      className="flex items-start gap-2.5 rounded-lg px-2.5 py-2.5 transition hover:bg-soft"
                    >
                      <span
                        className={clsx(
                          'mt-1.5 size-1.5 shrink-0 rounded-full',
                          isRead ? 'bg-line' : severityDot[notification.severity],
                        )}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span
                          className={clsx(
                            'block text-xs leading-5',
                            isRead ? 'font-medium text-body' : 'font-semibold text-ink',
                          )}
                        >
                          {notification.title}
                        </span>
                        <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.06em] text-slate-400">
                          {notification.category}
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })
            )}
          </ul>
          <div className="border-t border-line-soft p-1.5">
            <Link
              to="/"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium text-brand hover:bg-brand-soft"
            >
              View insights on the overview
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ProfileMenu() {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  useDismissable(open, containerRef, () => setOpen(false))

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex items-center gap-2 rounded-lg border border-transparent p-0.5 transition hover:bg-soft"
        aria-label="User profile menu"
      >
        <span className="grid size-8 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">
          MS
        </span>
        <span className="hidden text-left lg:block">
          <span className="block text-xs font-semibold leading-4 text-ink">Maria Santos</span>
          <span className="block text-[10px] leading-4 text-body">Provincial Health Officer</span>
        </span>
        <ChevronsUpDown className="hidden size-3 text-slate-400 lg:block" aria-hidden="true" />
      </button>

      {open ? (
        <div className="animate-rise absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-line-soft bg-surface shadow-pop">
          <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3">
            <span className="grid size-10 place-items-center rounded-full bg-brand text-xs font-bold text-white">
              MS
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Maria Santos</p>
              <p className="text-[11px] text-body">Provincial Health Officer · demo role</p>
            </div>
          </div>
          <div className="p-1.5">
            <Link
              to="/data-sources"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition hover:bg-soft"
            >
              <Database className="size-4 text-body" aria-hidden="true" />
              Data sources & limitations
            </Link>
            <Link
              to="/reports"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-ink transition hover:bg-soft"
            >
              <FileText className="size-4 text-body" aria-hidden="true" />
              Report workspace
            </Link>
          </div>
          <div className="flex items-start gap-2 border-t border-line-soft px-4 py-3 text-[10px] leading-4 text-body">
            <Info className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            Authentication and role management are outside this frontend prototype.
          </div>
        </div>
      ) : null}
    </div>
  )
}
