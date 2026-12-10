import clsx from 'clsx'
import type { CSSProperties, ReactNode } from 'react'

export type BadgeTone = 'neutral' | 'brand' | 'teal' | 'warning' | 'danger' | 'success' | 'outline'

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-soft text-body border-line-soft',
  brand: 'bg-brand-soft text-brand border-brand/15',
  teal: 'bg-teal-soft text-teal border-teal/15',
  warning: 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]/50',
  danger: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  success: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  outline: 'bg-transparent text-body border-line',
}

interface BadgeProps {
  tone?: BadgeTone
  children: ReactNode
  className?: string
  style?: CSSProperties
  dot?: boolean
}

export function Badge({ tone = 'neutral', children, className, style, dot = false }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-5',
        toneClasses[tone],
        className,
      )}
      style={style}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-current"
        />
      ) : null}
      {children}
    </span>
  )
}
