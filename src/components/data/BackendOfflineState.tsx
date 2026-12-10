import { RefreshCw, ServerOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import { API_BASE_URL } from '../../services/healthgapApi'
import { Button, buttonStyles } from '../common/Button'
import { Card } from '../common/Card'

interface BackendOfflineStateProps {
  message?: string | null
  onRetry?: () => void
  title?: string
}

export function BackendOfflineState({
  message,
  onRetry,
  title = 'FastAPI backend not reachable',
}: BackendOfflineStateProps) {
  return (
    <Card className="p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
          <ServerOff className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-body">
            {message ||
              `The frontend could not reach the FastAPI service at ${API_BASE_URL}.`}{' '}
            Start the backend so HealthGap PH can read{' '}
            <code className="font-mono text-[11px]">Bulacan_Public_Hospitals_and_Population.xlsx</code>{' '}
            directly without using mock data.
          </p>
          <p className="mt-2.5 rounded-md border border-line-soft bg-soft/60 px-3 py-2 font-mono text-[11px] text-ink">
            cd backend; uv run uvicorn app.main:app --reload --port 8000
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {onRetry ? (
              <Button variant="primary" size="sm" onClick={onRetry}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Retry connection
              </Button>
            ) : null}
            <Link to="/data-sources" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
              Open Data Sources
            </Link>
          </div>
        </div>
      </div>
    </Card>
  )
}
