import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { FileSpreadsheet } from 'lucide-react'
import { Sidebar } from '../components/layout/Sidebar'
import { Topbar } from '../components/layout/Topbar'
import { PageSkeleton } from '../components/common/StateViews'
import { useBackendContext } from '../context/BackendContext'

export function AppLayout() {
  const { overview } = useBackendContext()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('healthgap-sidebar') === 'collapsed'
    } catch {
      return false
    }
  })

  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem('healthgap-sidebar', next ? 'collapsed' : 'expanded')
      } catch {
        // Storage may be unavailable in strict privacy modes; collapse state still works for the session.
      }
      return next
    })
  }

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[80] -translate-y-20 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white transition focus:translate-y-0"
      >
        Skip to main content
      </a>
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={toggleCollapsed}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={clsx(
          'flex min-h-screen flex-col transition-[padding] duration-200 print:pl-0',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]',
        )}
      >
        <Topbar onOpenMobileNav={() => setMobileOpen(true)} />
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7 print:max-w-none print:px-0 print:py-0"
        >
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="border-t border-line-soft bg-surface print:hidden">
          <div className="mx-auto flex w-full max-w-[1560px] flex-col gap-2 px-4 py-4 text-[11px] text-body sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div className="flex items-center gap-1.5">
              <FileSpreadsheet className="size-3.5 text-teal" aria-hidden="true" />
              <span>
                HealthGap PH ·{' '}
                {overview
                  ? `Workbook: ${overview.meta.dataset.file_name}`
                  : 'Bulacan Public Hospitals & LGU Population DSS'}
              </span>
            </div>
            <p>
              Decision-support prototype based on the loaded Excel workbook. Not an official DOH,
              PSA, or LGU system.
            </p>
          </div>
        </footer>
      </div>
    </div>
  )
}
