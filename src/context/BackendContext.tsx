import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useApiQuery } from '../hooks/useApiQuery'
import {
  fetchDashboardOverview,
  reloadBackendWorkbook,
  type DashboardResponse,
} from '../services/healthgapApi'

interface BackendContextValue {
  overview: DashboardResponse | null
  status: 'loading' | 'ready' | 'error'
  error: string | null
  reloadTick: number
  isReloading: boolean
  refresh: () => void
  reloadWorkbook: () => Promise<{ changed: boolean } | null>
}

const BackendContext = createContext<BackendContextValue | null>(null)

export function BackendProvider({ children }: { children: ReactNode }) {
  const [reloadTick, setReloadTick] = useState(0)
  const [isReloading, setIsReloading] = useState(false)

  const query = useApiQuery(
    (signal) => fetchDashboardOverview(signal),
    [reloadTick],
  )

  const refresh = useCallback(() => {
    setReloadTick((tick) => tick + 1)
  }, [])

  const reloadWorkbook = useCallback(async () => {
    setIsReloading(true)
    try {
      const result = await reloadBackendWorkbook()
      setReloadTick((tick) => tick + 1)
      return { changed: result.changed }
    } catch {
      return null
    } finally {
      setIsReloading(false)
    }
  }, [])

  return (
    <BackendContext.Provider
      value={{
        overview: query.data,
        status: query.status,
        error: query.error,
        reloadTick,
        isReloading,
        refresh,
        reloadWorkbook,
      }}
    >
      {children}
    </BackendContext.Provider>
  )
}

export function useBackendContext(): BackendContextValue {
  const ctx = useContext(BackendContext)
  if (!ctx) {
    throw new Error('useBackendContext must be used inside BackendProvider.')
  }
  return ctx
}
