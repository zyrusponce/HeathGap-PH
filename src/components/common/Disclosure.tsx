import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import clsx from 'clsx'

interface DisclosureProps {
  title: string
  subtitle?: string
  children: ReactNode
  defaultOpen?: boolean
  className?: string
}

export function Disclosure({ title, subtitle, children, defaultOpen, className }: DisclosureProps) {
  return (
    <details
      className={clsx('group rounded-lg border border-line-soft bg-surface', className)}
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3 text-sm font-semibold text-ink marker:content-none [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {subtitle ? (
            <span className="mt-0.5 block text-xs font-normal leading-5 text-body">{subtitle}</span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-body transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-line-soft px-4 py-3 text-xs leading-6 text-body">
        {children}
      </div>
    </details>
  )
}
