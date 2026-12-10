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
import { facilityTypeMeta } from '../../data/mockFacilities'
import type { FacilityTypeCount } from '../../types/facility'
import { formatNumber } from '../../utils/format'
import { axisTickStyle, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme'

export function FacilityMixChart({ counts }: { counts: FacilityTypeCount[] }) {
  const data = counts.map((entry) => {
    const meta = facilityTypeMeta.find((item) => item.type === entry.type)
    return {
      name: meta?.pluralLabel ?? entry.type,
      shortName: meta?.shortLabel ?? entry.type,
      count: entry.count,
      color: meta?.color ?? '#64748B',
    }
  })
  const total = counts.reduce((sum, entry) => sum + entry.count, 0)

  return (
    <div
      className="h-[196px] w-full"
      role="img"
      aria-label={`Facility distribution: ${data.map((entry) => `${entry.name} ${entry.count}`).join(', ')}. Total ${total}.`}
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
            width={64}
            axisLine={false}
            tickLine={false}
            tick={axisTickStyle}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            itemStyle={tooltipItemStyle}
            cursor={{ fill: '#F1F5F9' }}
            formatter={(value) => [formatNumber(Number(value)), 'Facilities']}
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
