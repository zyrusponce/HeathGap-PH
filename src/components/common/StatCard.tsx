import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import clsx from 'clsx'
import { Card } from './Card'

type StatTone = 'brand' | 'teal' | 'warning' | 'danger'

const toneClasses: Record<StatTone, string> = {
  brand: 'bg-brand-soft text-brand',
  teal: 'bg-teal-soft text-teal',
  warning: 'bg-[#FFF7ED] text-[#C2410C]',
  danger: 'bg-[#FEF2F2] text-[#B91C1C]',
}

interface StatCardProps {
  label: string
  value: ReactNode
  icon: LucideIcon
  supporting: ReactNode
  tone?: StatTone
  action?: ReactNode
  className?: string
}

export function StatCard({
  label,
  value,
  icon: Icon,
  supporting,
  tone = 'brand',
  action,
  className,
}: StatCardProps) {
  return (
    <Card className={clsx('p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-body">
            {label}
          </p>
          <p className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink tabular-nums">
            {value}
          </p>
        </div>
        <span
          aria-hidden="true"
          className={clsx('grid size-9 shrink-0 place-items-center rounded-lg', toneClasses[tone])}
        >
          <Icon className="size-[18px]" strokeWidth={1.9} />
        </span>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <p className="text-xs leading-5 text-body">{supporting}</p>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </Card>
  )
}
