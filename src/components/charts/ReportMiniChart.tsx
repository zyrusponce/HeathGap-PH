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
import { axisTickStyle, coverageColor, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme'

interface ReportMiniChartProps {
  data: { name: string; value: number }[]
  unit: string
}

export function ReportMiniChart({ data, unit }: ReportMiniChartProps) {
  const isPercentage = unit === '%'

  return (
    <div
      className="w-full"
      style={{ height: Math.max(170, data.length * 28 + 26) }}
      role="img"
      aria-label={`${data.map((entry) => `${entry.name}: ${entry.value}${unit}`).join(', ')}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 42, bottom: 0, left: 0 }}
          barCategoryGap={6}
        >
          <XAxis
            type="number"
            hide
            domain={isPercentage ? [0, 100] : [0, 'dataMax + 2']}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={104}
            axisLine={false}
            tickLine={false}
            tick={{ ...axisTickStyle, fontSize: 10 }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            itemStyle={tooltipItemStyle}
            cursor={{ fill: '#F1F5F9' }}
            formatter={(value) => [`${value}${unit}`, 'Value']}
          />
          <Bar dataKey="value" radius={[0, 3, 3, 0]} barSize={11} animationDuration={350}>
            {data.map((entry) => (
              <Cell
                key={entry.name}
                fill={isPercentage ? coverageColor(entry.value) : '#18505F'}
              />
            ))}
            <LabelList
              dataKey="value"
              position="right"
              fill="#475569"
              fontSize={9}
              fontWeight={600}
              formatter={(value) => `${value}${unit}`}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
