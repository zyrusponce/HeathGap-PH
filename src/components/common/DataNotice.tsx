import { FlaskConical, Info, ShieldAlert, TriangleAlert } from 'lucide-react'
import clsx from 'clsx'
import type { ReactNode } from 'react'

type NoticeTone = 'info' | 'warning' | 'danger' | 'demo'

const toneStyles: Record<NoticeTone, { wrapper: string; icon: string; Icon: typeof Info }> = {
  info: {
    wrapper: 'border-brand/15 bg-brand-soft/60 text-ink',
    icon: 'text-brand',
    Icon: Info,
  },
  warning: {
    wrapper: 'border-[#FED7AA] bg-[#FFFBEB] text-ink',
    icon: 'text-[#B45309]',
    Icon: TriangleAlert,
  },
  danger: {
    wrapper: 'border-[#FECACA] bg-[#FEF2F2] text-ink',
    icon: 'text-[#B91C1C]',
    Icon: ShieldAlert,
  },
  demo: {
    wrapper: 'border-teal/20 bg-teal-soft/70 text-ink',
    icon: 'text-teal',
    Icon: FlaskConical,
  },
}

interface DataNoticeProps {
  tone?: NoticeTone
  title?: string
  children: ReactNode
  className?: string
  compact?: boolean
}

export function DataNotice({
  tone = 'demo',
  title,
  children,
  className,
  compact = false,
}: DataNoticeProps) {
  const { wrapper, icon, Icon } = toneStyles[tone]

  return (
    <div
      className={clsx(
        'flex items-start gap-3 rounded-lg border',
        compact ? 'px-3 py-2.5' : 'px-4 py-3',
        wrapper,
        className,
      )}
    >
      <Icon className={clsx('mt-0.5 size-4 shrink-0', icon)} aria-hidden="true" />
      <div className="min-w-0 text-xs leading-5">
        {title ? <p className="font-semibold text-ink">{title}</p> : null}
        <div className={title ? 'mt-0.5 text-body' : 'text-body'}>{children}</div>
      </div>
    </div>
  )
}
