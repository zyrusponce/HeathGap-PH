import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { AccessMetrics } from '../../types/community'
import { formatNumber, formatPct } from '../../utils/format'
import {
  chartColors,
  tooltipItemStyle,
  tooltipLabelStyle,
  tooltipStyle,
} from './chartTheme'

interface AccessibilityDonutProps {
  metrics: AccessMetrics
}

export function AccessibilityDonut({ metrics }: AccessibilityDonutProps) {
  const data = [
    {
      name: 'Accessible population',
      shortName: 'Accessible',
      value: metrics.coveredPopulation,
      color: chartColors.teal,
    },
    {
      name: 'Limited access',
      shortName: 'Limited access',
      value: metrics.limitedPopulation,
      color: chartColors.amber,
    },
    {
      name: 'No nearby facility',
      shortName: 'No nearby facility',
      value: metrics.withoutPopulation,
      color: chartColors.danger,
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px] sm:items-center">
      <div
        className="relative mx-auto h-[210px] w-full max-w-[300px]"
        role="img"
        aria-label={`Accessibility distribution. Accessible ${formatPct(metrics.coveragePct)}, limited access ${formatNumber(metrics.limitedPopulation)} residents, no nearby facility ${formatNumber(metrics.withoutPopulation)} residents.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={62}
              outerRadius={88}
              paddingAngle={2}
              stroke="#FFFFFF"
              strokeWidth={2}
              animationDuration={500}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={tooltipLabelStyle}
              itemStyle={tooltipItemStyle}
              formatter={(value) => [formatNumber(Number(value)), 'Residents']}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="text-[26px] font-semibold leading-none tracking-tight text-ink tabular-nums">
              {formatPct(metrics.coveragePct)}
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-body">
              Modeled coverage
            </p>
          </div>
        </div>
      </div>

      <ul className="space-y-2.5">
        {data.map((entry) => (
          <li key={entry.name} className="flex items-start gap-2.5">
            <span
              className="mt-1 size-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-medium leading-4 text-body">{entry.shortName}</p>
              <p className="text-xs font-semibold text-ink tabular-nums">
                {formatNumber(entry.value)}
                <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                  {formatPct((entry.value / Math.max(1, metrics.population)) * 100)}
                </span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
