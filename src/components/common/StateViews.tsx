import { CircleAlert, LoaderCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'
import { Card } from './Card'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: {
    label: string
    onClick: () => void
  }
  compact?: boolean
}

export function EmptyState({ icon: Icon, title, description, action, compact }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center px-6 text-center ${compact ? 'py-8' : 'py-14'}`}
    >
      <span className="grid size-11 place-items-center rounded-xl border border-line-soft bg-soft text-body">
        <Icon className="size-5" strokeWidth={1.8} />
      </span>
      <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-5 text-body">{description}</p>
      {action ? (
        <Button variant="secondary" size="sm" className="mt-4" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  description?: string
  onRetry?: () => void
  children?: ReactNode
}

export function ErrorState({
  title = 'Something went wrong',
  description = 'This section could not be displayed. Try again or move to another page.',
  onRetry,
  children,
}: ErrorStateProps) {
  return (
    <Card className="p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
          <CircleAlert className="size-5" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-body">{description}</p>
          {children}
          {onRetry ? (
            <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  )
}

export function InlineLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-xs font-medium text-body">
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      {label}…
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading page">
      <div className="space-y-2">
        <div className="h-3 w-24 animate-pulse rounded bg-line-soft" />
        <div className="h-7 w-64 animate-pulse rounded bg-line-soft" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-line-soft" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Card key={item} className="p-5">
            <div className="h-3 w-28 animate-pulse rounded bg-line-soft" />
            <div className="mt-4 h-7 w-20 animate-pulse rounded bg-line-soft" />
            <div className="mt-4 h-3 w-full animate-pulse rounded bg-line-soft" />
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <div className="h-4 w-40 animate-pulse rounded bg-line-soft" />
        <div className="mt-5 h-64 animate-pulse rounded-lg bg-line-soft/70" />
      </Card>
    </div>
  )
}
