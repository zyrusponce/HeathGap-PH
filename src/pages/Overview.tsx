import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  FileText,
  GitCompareArrows,
  Link2,
  ShieldAlert,
  Target,
  Users,
} from 'lucide-react'
import { useBackendContext } from '../context/BackendContext'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchPriorityRankings } from '../services/healthgapApi'
import { buildBackendInsights } from '../utils/backendInsights'
import { formatDateNumeric, formatNumber } from '../utils/format'
import { PageHeader } from '../components/common/PageHeader'
import { StatCard } from '../components/common/StatCard'
import { Card, CardHeader } from '../components/common/Card'
import { DataNotice } from '../components/common/DataNotice'
import { buttonStyles } from '../components/common/Button'
import { PageSkeleton } from '../components/common/StateViews'
import { BackendOfflineState } from '../components/data/BackendOfflineState'
import { BenchmarkDonut } from '../components/charts/BenchmarkDonut'
import { OwnershipMixChart } from '../components/charts/OwnershipMixChart'
import { PriorityCommunitiesTable } from '../components/dashboard/PriorityCommunitiesTable'
import { InsightList } from '../components/dashboard/InsightList'

export default function Overview() {
  const { overview, status, error, reloadTick, refresh } = useBackendContext()
  const priorityQuery = useApiQuery(
    (signal) => fetchPriorityRankings({}, signal),
    [reloadTick],
  )

  const insights = useMemo(
    () => (overview ? buildBackendInsights(overview) : []),
    [overview],
  )

  if (status === 'loading' && !overview) {
    return <PageSkeleton />
  }

  if (status === 'error' || !overview) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Bulacan decision support"
          title="Healthcare access at a glance"
          description="Identify where public hospital capacity falls short of LGU population need using the Bulacan workbook."
        />
        <BackendOfflineState message={error} onRetry={refresh} />
      </div>
    )
  }

  const { meta, province, gap_summary, priority_summary } = overview
  const rankingRows = priorityQuery.data?.rows ?? priority_summary.top_lgus
  const benchmarkValue = gap_summary.benchmark.population_per_facility

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bulacan decision support"
        title="Healthcare access at a glance"
        description="LGU-level public hospital and 2024 PSA population summary loaded directly from the Bulacan Excel workbook."
        actions={
          <>
            <Link to="/scenario-planning" className={buttonStyles({ variant: 'secondary' })}>
              <GitCompareArrows className="size-4" aria-hidden="true" />
              Simulate investment
            </Link>
            <Link to="/reports" className={buttonStyles({ variant: 'primary' })}>
              <FileText className="size-4" aria-hidden="true" />
              Generate briefing
            </Link>
          </>
        }
      />

      <DataNotice tone="info" title={`Source workbook: ${meta.dataset.file_name}`}>
        Showing {province.lgu_count} cities and municipalities ({formatNumber(province.total_population)}{' '}
        residents) and {province.public_hospital_count} listed public hospitals.{' '}
        {meta.dataset.coverage_note} Barangay records, beds, staffing, and travel times are not
        present; hospital coordinates come from the supplemental Bulacan spatial dataset.{' '}
        <Link to="/data-sources" className="font-semibold text-brand hover:underline">
          Inspect validation & gaps
        </Link>
        .
      </DataNotice>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Covered population"
          value={formatNumber(province.total_population)}
          icon={Users}
          supporting={`${province.lgu_count} Bulacan LGUs (2024 PSA Census column).`}
          tone="brand"
        />
        <StatCard
          label="Public hospitals"
          value={formatNumber(province.public_hospital_count)}
          icon={Building2}
          supporting={`${province.population_per_public_hospital ? formatNumber(province.population_per_public_hospital) : '—'} residents/hospital · ${province.public_hospitals_per_10k.toFixed(2)} per 10k.`}
          tone="teal"
        />
        <StatCard
          label="LGUs below benchmark"
          value={formatNumber(gap_summary.lgu_below_benchmark)}
          icon={ShieldAlert}
          supporting={`At ${formatNumber(benchmarkValue)} residents per public hospital (${gap_summary.lgu_meeting_benchmark} meeting).`}
          tone="danger"
        />
        <StatCard
          label="Estimated hospital gap"
          value={formatNumber(gap_summary.total_facility_gap)}
          icon={Target}
          supporting={`${gap_summary.total_required_facilities} required at benchmark · highest gap: ${gap_summary.highest_gap_lgu ?? 'None'}.`}
          tone="warning"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader
            title="Planning-benchmark population balance"
            description="Residents within vs. above the configurable residents-per-public-hospital benchmark."
            action={
              <span className="text-[11px] font-medium text-body">
                Loaded {formatDateNumeric(new Date(meta.dataset.loaded_at))}
              </span>
            }
          />
          <div className="px-5 py-5">
            <BenchmarkDonut
              totalPopulation={province.total_population}
              residentsAboveBenchmark={gap_summary.total_additional_residents_above_benchmark}
              benchmarkPerHospital={benchmarkValue}
            />
          </div>
          <div className="border-t border-line-soft px-5 py-3">
            <p className="flex items-start gap-1.5 text-[10px] leading-4 text-body">
              <Link2 className="mt-0.5 size-3 shrink-0 text-slate-400" aria-hidden="true" />
              {gap_summary.benchmark.note} Travel-time and distance accessibility are unavailable
              (no official boundary polygons or road network loaded).
            </p>
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader
            title="Public hospital ownership mix"
            description="Derived from the workbook Classification column."
            action={
              <span className="text-[11px] font-medium text-body">
                {province.public_hospital_count} total
              </span>
            }
          />
          <div className="px-5 py-5">
            <OwnershipMixChart counts={province.ownership_mix} />
          </div>
          <div className="border-t border-line-soft px-5 py-3">
            <p className="text-[10px] leading-4 text-body">
              Includes public hospitals only. Private hospitals, RHUs, and barangay health stations
              are not in the workbook.
            </p>
          </div>
        </Card>

        <div className="xl:col-span-7">
          <PriorityCommunitiesTable rankings={rankingRows} />
        </div>
        <div className="xl:col-span-5">
          <InsightList insights={insights} />
        </div>
      </div>
    </div>
  )
}
