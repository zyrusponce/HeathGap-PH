import { FileSpreadsheet, MapPin, PanelLeftClose, PanelLeftOpen, ServerOff, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import clsx from 'clsx'
import { useBackendContext } from '../../context/BackendContext'
import { navigation, navigationGroups } from '../../routes/navigation'
import { BrandIcon, BrandLockup } from './BrandMark'

interface SidebarContentProps {
  collapsed: boolean
  showCollapseControl?: boolean
  onToggleCollapse?: () => void
  onCloseMobile?: () => void
}

function SidebarContent({
  collapsed,
  showCollapseControl = false,
  onToggleCollapse,
  onCloseMobile,
}: SidebarContentProps) {
  const { overview, status } = useBackendContext()
  const dataset = overview?.meta.dataset

  return (
    <div className="flex h-full flex-col">
      <div
        className={clsx(
          'flex h-16 shrink-0 items-center border-b border-line-soft',
          collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4',
        )}
      >
        {collapsed ? <BrandIcon size={26} /> : <BrandLockup />}
        <div className="flex items-center gap-1">
          {showCollapseControl ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="grid size-8 place-items-center rounded-lg text-body transition hover:bg-soft hover:text-ink"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </button>
          ) : null}
          {onCloseMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="grid size-8 place-items-center rounded-lg text-body transition hover:bg-soft hover:text-ink"
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </div>

      <div className={clsx('shrink-0', collapsed ? 'px-2 py-3' : 'px-3 py-3')}>
        {collapsed ? (
          <div
            className="grid h-12 place-items-center rounded-lg border border-line-soft bg-soft/70 text-brand"
            title={
              dataset
                ? `Province of Bulacan · ${dataset.lgu_count} LGUs · ${dataset.public_hospital_count} public hospitals`
                : 'Province of Bulacan · Workbook scope'
            }
          >
            <MapPin className="size-4" aria-hidden="true" />
            <span className="sr-only">Geographic scope: Province of Bulacan</span>
          </div>
        ) : (
          <div className="rounded-lg border border-line-soft bg-soft/70 p-3">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink">Province of Bulacan</p>
                <p className="mt-0.5 text-[11px] leading-4 text-body">
                  {dataset
                    ? `${dataset.lgu_count} LGUs · ${dataset.public_hospital_count} public hospitals`
                    : status === 'error'
                      ? 'Backend offline'
                      : 'Loading workbook…'}
                </p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1.5 border-t border-line-soft pt-2 text-[10px] font-medium text-body">
              <span
                className={clsx(
                  'size-1.5 rounded-full',
                  status === 'ready'
                    ? 'bg-teal'
                    : status === 'error'
                      ? 'bg-[#B91C1C]'
                      : 'bg-slate-400',
                )}
                aria-hidden="true"
              />
              {status === 'ready'
                ? 'LGU-level workbook data'
                : status === 'error'
                  ? 'API disconnected'
                  : 'Checking API'}
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-3" aria-label="Primary navigation">
        {navigationGroups.map((group) => (
          <div key={group} className={clsx(collapsed ? 'mt-3 first:mt-0' : 'mt-5 first:mt-0')}>
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-7 bg-line-soft" aria-hidden="true" />
            ) : (
              <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-400">
                {group}
              </p>
            )}
            <ul className="space-y-0.5">
              {navigation
                .filter((item) => item.group === group)
                .map((item) => {
                  const Icon = item.icon
                  return (
                    <li key={item.href}>
                      <NavLink
                        to={item.href}
                        end={item.href === '/'}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          clsx(
                            'group flex items-center rounded-lg text-[13px] font-medium transition-colors',
                            collapsed ? 'h-10 justify-center' : 'h-9 gap-2.5 px-2.5',
                            isActive
                              ? 'bg-brand text-white'
                              : 'text-body hover:bg-soft hover:text-ink',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={clsx(
                                'size-[17px] shrink-0',
                                isActive ? 'text-white' : 'text-slate-400 group-hover:text-body',
                              )}
                              strokeWidth={1.9}
                              aria-hidden="true"
                            />
                            {collapsed ? (
                              <span className="sr-only">{item.label}</span>
                            ) : (
                              <span className="truncate">{item.label}</span>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  )
                })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-line-soft p-3">
        {collapsed ? (
          <div
            className={clsx(
              'grid h-9 place-items-center rounded-lg',
              status === 'error' ? 'text-[#B91C1C]' : 'text-teal',
            )}
            title={
              dataset
                ? `Workbook source: ${dataset.file_name}`
                : 'Bulacan Excel workbook source'
            }
          >
            {status === 'error' ? (
              <ServerOff className="size-4" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="size-4" aria-hidden="true" />
            )}
            <span className="sr-only">Bulacan workbook source</span>
          </div>
        ) : (
          <div className="rounded-lg border border-teal/15 bg-teal-soft/60 px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal">
              <FileSpreadsheet className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {dataset ? 'Excel workbook active' : 'Workbook backend'}
              </span>
            </div>
            <p className="mt-1 truncate text-[10px] leading-4 text-body">
              {dataset
                ? `${dataset.file_name} · ${dataset.lgu_count} LGUs`
                : 'Reads Bulacan_Public_Hospitals_and_Population.xlsx via FastAPI.'}
            </p>
          </div>
        )}
        {!collapsed ? (
          <p className="mt-2 px-1 text-[10px] text-slate-400">
            {dataset ? `SHA-256 ${dataset.sha256.slice(0, 10)}…` : 'FastAPI + Pandas DSS'}
          </p>
        ) : null}
      </div>
    </div>
  )
}

interface SidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapse: () => void
  onCloseMobile: () => void
}

export function Sidebar({ collapsed, mobileOpen, onToggleCollapse, onCloseMobile }: SidebarProps) {
  return (
    <>
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-line-soft bg-surface transition-[width] duration-200 lg:block print:hidden',
          collapsed ? 'w-[76px]' : 'w-[264px]',
        )}
        aria-label="Sidebar"
      >
        <SidebarContent
          collapsed={collapsed}
          showCollapseControl
          onToggleCollapse={onToggleCollapse}
        />
      </aside>

      <div
        className={clsx(
          'fixed inset-0 z-50 lg:hidden print:hidden',
          mobileOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
      >
        <button
          type="button"
          tabIndex={mobileOpen ? 0 : -1}
          className={clsx(
            'absolute inset-0 bg-ink/40 transition-opacity duration-200',
            mobileOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={onCloseMobile}
          aria-label="Close navigation overlay"
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Main navigation"
          className={clsx(
            'absolute inset-y-0 left-0 w-[288px] border-r border-line-soft bg-surface shadow-pop transition-transform duration-200',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <SidebarContent collapsed={false} onCloseMobile={onCloseMobile} />
        </div>
      </div>
    </>
  )
}
