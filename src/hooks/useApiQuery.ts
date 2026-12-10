import { useCallback, useEffect, useRef, useState } from 'react'

export type ApiQueryState<T> =
  | { status: 'loading'; data: T | null; error: null }
  | { status: 'ready'; data: T; error: null }
  | { status: 'error'; data: T | null; error: string }

/**
 * Fetches data from a FastAPI endpoint with abort cancellation and stale-data preservation
 * during parameter updates.
 */
export function useApiQuery<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
) {
  const [refreshTick, setRefreshTick] = useState(0)
  const latestDataRef = useRef<T | null>(null)
  const [state, setState] = useState<ApiQueryState<T>>({
    status: 'loading',
    data: null,
    error: null,
  })

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setState({
      status: 'loading',
      data: latestDataRef.current,
      error: null,
    })

    fetcher(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        latestDataRef.current = result
        setState({ status: 'ready', data: result, error: null })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        const message =
          err instanceof Error ? err.message : 'Unable to reach the HealthGap PH backend.'
        setState({ status: 'error', data: latestDataRef.current, error: message })
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, refreshTick])

  return {
    ...state,
    isLoading: state.status === 'loading',
    refetch,
  }
}
