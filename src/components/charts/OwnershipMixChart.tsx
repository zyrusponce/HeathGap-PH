import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { ClassificationCount } from '../../services/healthgapApi'
import { formatNumber } from '../../utils/format'
import {
  axisTickStyle,
  chartColors,
  tooltipItemStyle,
  tooltipLabelStyle,
  tooltipStyle,
} from './chartTheme'

const palette = [
  chartColors.brand,
  chartColors.teal,
  chartColors.amber,
  chartColors.slate,
  chartColors.orange,
]

export function OwnershipMixChart({ counts }: { counts: ClassificationCount[] }) {
  const data = counts.map((entry, index) => ({
    name: entry.label,
    shortName: entry.label.replace(' government', ''),
    count: entry.count,
    color: palette[index % palette.length],
  }))
  const total = counts.reduce((sum, entry) => sum + entry.count, 0)

  return (
    <div
      className="h-[196px] w-full"
      role="img"
      aria-label={`Public hospital ownership mix: ${data.map((entry) => `${entry.name} ${entry.count}`).join(', ')}. Total ${total}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 2, right: 34, bottom: 0, left: 0 }}
          barCategoryGap={12}
        >
          <XAxis type="number" hide domain={[0, 'dataMax + 2']} />
          <YAxis
            type="category"
            dataKey="shortName"
            width={88}
            axisLine={false}
            tickLine={false}
            tick={axisTickStyle}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            itemStyle={tooltipItemStyle}
            cursor={{ fill: '#F1F5F9' }}
            formatter={(value) => [formatNumber(Number(value)), 'Public hospitals']}
          />
          <Bar dataKey="count" radius={[4, 4, 4, 4]} barSize={16} animationDuration={450}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
            <LabelList
              dataKey="count"
              position="right"
              fill="#0F172A"
              fontSize={11}
              fontWeight={600}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
