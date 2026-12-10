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
import { formatNumber } from '../../utils/format'
import {
  axisTickStyle,
  coverageColor,
  tooltipItemStyle,
  tooltipLabelStyle,
  tooltipStyle,
} from './chartTheme'

export interface CoverageChartDatum {
  id: string
  name: string
  coveragePct: number
  population: number
}

interface CommunityCoverageChartProps {
  data: CoverageChartDatum[]
  height?: number
}

export function CommunityCoverageChart({ data, height }: CommunityCoverageChartProps) {
  const chartHeight = height ?? Math.max(260, data.length * 30 + 48)

  return (
    <div
      className="w-full"
      style={{ height: chartHeight }}
      role="img"
      aria-label={`Coverage by community. ${data.map((entry) => `${entry.name} ${entry.coveragePct.toFixed(1)} percent`).join(', ')}.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 6, right: 42, bottom: 0, left: 0 }}
          barCategoryGap={7}
        >
          <XAxis
            type="number"
            domain={[0, 100]}
            tickFormatter={(value) => `${value}%`}
            axisLine={false}
            tickLine={false}
            tick={axisTickStyle}
            height={24}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={108}
            axisLine={false}
            tickLine={false}
            tick={{ ...axisTickStyle, fontSize: 11 }}
          />
          <ReferenceLine
            x={coverageAssumptions.underservedThresholdPct}
            stroke="#B45309"
            strokeDasharray="4 4"
            label={{
              value: '70% threshold',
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
            formatter={(value) => [`${Number(value).toFixed(1)}% covered`, 'Modeled coverage']}
          />
          <Bar dataKey="coveragePct" radius={[0, 4, 4, 0]} barSize={13} animationDuration={450}>
            {data.map((entry) => (
              <Cell key={entry.id} fill={coverageColor(entry.coveragePct)} />
            ))}
            <LabelList
              dataKey="coveragePct"
              position="right"
              fill="#475569"
              fontSize={10}
              fontWeight={600}
              formatter={(value) => `${Number(value).toFixed(0)}%`}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="sr-only">
        {data.map((entry) => `${entry.name}: ${formatNumber(entry.population)} residents`).join('; ')}
      </p>
    </div>
  )
}
