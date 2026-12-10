import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { priorityClassMeta } from '../../utils/priorityMeta'
import type { PriorityRow } from '../../services/healthgapApi'
import { formatNumber } from '../../utils/format'
import { Card, CardHeader } from '../common/Card'
import { PriorityBadge } from '../common/PriorityBadge'
import { ScoreBar } from '../common/ScoreBar'

export function PriorityCommunitiesTable({ rankings }: { rankings: PriorityRow[] }) {
  return (
    <Card>
      <CardHeader
        title="Priority LGUs"
        description="Highest-ranked cities and municipalities under the default 3-criterion weights."
        action={
          <Link
            to="/priority-ranking"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:text-brand-dark"
          >
            Full ranking
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />
      <div className="overflow-x-auto">
        <table className="data-table min-w-[500px] [&_td]:px-3 [&_th]:px-3">
          <thead>
            <tr>
              <th scope="col" className="text-center">
                #
              </th>
              <th scope="col">City / Municipality</th>
              <th scope="col" className="text-right">
                2024 Population
              </th>
              <th scope="col" className="text-right">
                Public Hospitals
              </th>
              <th scope="col" className="w-[132px]">
                Priority
              </th>
            </tr>
          </thead>
          <tbody>
            {rankings.slice(0, 5).map((ranking) => (
              <tr key={ranking.lgu_id}>
                <td className="text-center text-xs font-semibold text-slate-400 tabular-nums">
                  {ranking.rank}
                </td>
                <td>
                  <Link
                    to={`/priority-ranking?lgu=${ranking.lgu_id}`}
                    className="group"
                  >
                    <span className="block text-[13px] font-semibold text-ink group-hover:text-brand">
                      {ranking.name}
                    </span>
                    <span className="block text-[11px] capitalize text-body">
                      {ranking.type} · Gap: {ranking.facility_gap}
                    </span>
                  </Link>
                </td>
                <td className="whitespace-nowrap text-right text-xs text-body tabular-nums">
                  {formatNumber(ranking.population)}
                </td>
                <td className="text-right text-xs text-body tabular-nums">
                  {ranking.public_hospital_count}
                </td>
                <td>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-ink tabular-nums">
                        {ranking.score.toFixed(1)}
                      </span>
                      <PriorityBadge classification={ranking.classification} />
                    </div>
                    <ScoreBar
                      value={ranking.score}
                      color={priorityClassMeta[ranking.classification].color}
                      height="sm"
                      label={`${ranking.score.toFixed(1)} out of 100 priority score`}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line-soft px-5 py-3 text-[10px] leading-4 text-body">
        Score combines normalized residents per public hospital (50%), public hospital deficit
        (30%), and the zero-facility flag (20%) across the 14 LGUs in the workbook.
      </p>
    </Card>
  )
}
