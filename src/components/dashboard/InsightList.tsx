import {
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  Info,
  TriangleAlert,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import type { Insight, InsightSeverity } from '../../utils/insights'
import { Card, CardHeader } from '../common/Card'
import { Badge } from '../common/Badge'

const severityStyles: Record<
  InsightSeverity,
  { Icon: typeof Info; wrapper: string; icon: string }
> = {
  critical: {
    Icon: TriangleAlert,
    wrapper: 'bg-[#FEF2F2]',
    icon: 'text-[#B91C1C]',
  },
  warning: {
    Icon: CircleAlert,
    wrapper: 'bg-[#FFF7ED]',
    icon: 'text-[#C2410C]',
  },
  info: {
    Icon: Info,
    wrapper: 'bg-brand-soft',
    icon: 'text-brand',
  },
  positive: {
    Icon: CheckCircle2,
    wrapper: 'bg-[#F0FDF4]',
    icon: 'text-[#15803D]',
  },
}

export function InsightList({ insights }: { insights: Insight[] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Workbook insights"
        description="Calculated directly from the Bulacan Excel workbook."
        action={<Badge tone="teal">Workbook data</Badge>}
      />
      <ul className="flex-1 divide-y divide-line-soft">
        {insights.map((insight) => {
          const { Icon, wrapper, icon } = severityStyles[insight.severity]
          return (
            <li key={insight.id}>
              <Link
                to={insight.href}
                className="group flex items-start gap-3 px-5 py-3.5 transition hover:bg-soft/60"
              >
                <span className={clsx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-md', wrapper)}>
                  <Icon className={clsx('size-3.5', icon)} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                    {insight.category}
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold leading-5 text-ink group-hover:text-brand">
                    {insight.title}
                  </span>
                  <span className="mt-1 block text-[11px] leading-5 text-body">
                    {insight.description}
                  </span>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-brand">
                    {insight.linkLabel}
                    <ArrowUpRight className="size-3" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
