import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { coverageAssumptions } from '../../data/mockPopulation'
import {
  axisTickStyle,
  chartColors,
  tooltipItemStyle,
  tooltipLabelStyle,
  tooltipStyle,
} from './chartTheme'

interface ScenarioComparisonChartProps {
  baseline: number
  proposed: number
}

export function ScenarioComparisonChart({ baseline, proposed }: ScenarioComparisonChartProps) {
  const data = [
    { name: 'Baseline', coverage: baseline, color: chartColors.slate },
    { name: 'Proposed', coverage: proposed, color: chartColors.teal },
  ]

  return (
    <div
      className="h-[214px] w-full"
      role="img"
      aria-label={`Baseline modeled coverage ${baseline.toFixed(1)} percent. Proposed coverage ${proposed.toFixed(1)} percent.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 18, right: 12, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ ...axisTickStyle, fontSize: 11, fontWeight: 600 }}
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(value) => `${value}%`}
            axisLine={false}
            tickLine={false}
            tick={axisTickStyle}
            width={40}
          />
          <ReferenceLine
            y={coverageAssumptions.underservedThresholdPct}
            stroke="#B45309"
            strokeDasharray="4 4"
            label={{
              value: '70% reference',
              position: 'insideTopRight',
              fill: '#B45309',
              fontSize: 9,
            }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            itemStyle={tooltipItemStyle}
            cursor={{ fill: '#F1F5F9' }}
            formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Modeled coverage']}
          />
          <Bar dataKey="coverage" radius={[4, 4, 0, 0]} barSize={54} animationDuration={500}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
            <LabelList
              dataKey="coverage"
              position="top"
              fill="#0F172A"
              fontSize={12}
              fontWeight={600}
              formatter={(value) => `${Number(value).toFixed(1)}%`}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
