import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { facilityTypeMeta } from '../../data/mockFacilities'
import { formatNumber } from '../../utils/format'
import { axisTickStyle, tooltipItemStyle, tooltipLabelStyle, tooltipStyle } from './chartTheme'

export interface MunicipalityFacilityDatum {
  municipality: string
  hospital: number
  rhu: number
  bhs: number
  other: number
}

export function MunicipalityFacilityChart({ data }: { data: MunicipalityFacilityDatum[] }) {
  return (
    <div>
      <div
        className="w-full"
        style={{ height: Math.max(240, data.length * 42 + 24) }}
        role="img"
        aria-label={`Facilities by municipality: ${data
          .map(
            (entry) =>
              `${entry.municipality} has ${entry.hospital + entry.rhu + entry.bhs + entry.other} facilities`,
          )
          .join(', ')}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
            barCategoryGap={10}
          >
            <XAxis type="number" allowDecimals={false} hide />
            <YAxis
              type="category"
              dataKey="municipality"
              width={88}
              axisLine={false}
              tickLine={false}
              tick={{ ...axisTickStyle, fontSize: 11 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={tooltipLabelStyle}
              itemStyle={tooltipItemStyle}
              cursor={{ fill: '#F1F5F9' }}
              formatter={(value, name) => [formatNumber(Number(value)), String(name)]}
            />
            {facilityTypeMeta.map((meta) => (
              <Bar
                key={meta.type}
                dataKey={meta.type}
                name={meta.shortLabel}
                stackId="facilities"
                fill={meta.color}
                barSize={15}
                animationDuration={450}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2" aria-label="Facility type legend">
        {facilityTypeMeta.map((meta) => (
          <li key={meta.type} className="flex items-center gap-1.5 text-[11px] text-body">
            <span
              className="size-2 rounded-sm"
              style={{ backgroundColor: meta.color }}
              aria-hidden="true"
            />
            {meta.shortLabel}
          </li>
        ))}
      </ul>
    </div>
  )
}
