import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  CircleAlert,
  Database,
  FileSpreadsheet,
  FlaskConical,
  Info,
  Search,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react'
import { useBackendContext } from '../context/BackendContext'
import { useApiQuery } from '../hooks/useApiQuery'
import { fetchBackendValidation } from '../services/healthgapApi'
import { PageHeader } from '../components/common/PageHeader'
import { Card, CardHeader } from '../components/common/Card'
import { DataNotice } from '../components/common/DataNotice'
import { Badge } from '../components/common/Badge'
import { BackendStatusCard } from '../components/data/BackendStatusCard'
import { EmptyState } from '../components/common/StateViews'
import { buttonStyles } from '../components/common/Button'

export default function DataSources() {
  const { reloadTick } = useBackendContext()
  const [severityFilter, setSeverityFilter] = useState<'all' | 'error' | 'warning' | 'info'>('all')
  const [issueQuery, setIssueQuery] = useState('')

  const validationQuery = useApiQuery(
    (signal) => fetchBackendValidation(signal),
    [reloadTick],
  )

  const validation = validationQuery.data

  const filteredIssues = useMemo(() => {
    const term = issueQuery.trim().toLowerCase()
    return (validation?.issues ?? []).filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) return false
      if (!term) return true
      return (
        issue.message.toLowerCase().includes(term) ||
        issue.code.toLowerCase().includes(term) ||
        (issue.sheet ?? '').toLowerCase().includes(term)
      )
    })
  }, [validation?.issues, severityFilter, issueQuery])

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Reference & governance"
        title="Data sources & validation"
        description="Inspect the Excel workbook powering HealthGap PH, column profiles, validation issues, and supported vs. unavailable indicators."
        actions={
          <Link to="/reports" className={buttonStyles({ variant: 'secondary' })}>
            <FlaskConical className="size-4" aria-hidden="true" />
            Report workspace
          </Link>
        }
      />

      <DataNotice tone="info" title="Excel workbook is the single source of truth">
        The FastAPI backend reads{' '}
        <code className="font-mono text-[11px]">
          datatsets/Bulacan_Public_Hospitals_and_Population.xlsx
        </code>{' '}
        directly without inventing missing barangays, beds, or workforce counts. Hospital
        coordinates and LGU bounding boxes are joined from the supplemental Bulacan spatial
        dataset.
      </DataNotice>

      <BackendStatusCard />

      {validation ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {validation.sheets.map((sheet) => (
              <Card key={sheet.name} className="overflow-hidden">
                <CardHeader
                  title={sheet.name}
                  description={`Role: ${sheet.role.replaceAll('_', ' ')} · Header row ${sheet.header_row} · ${sheet.data_rows} data rows (${sheet.total_rows_skipped} total row skipped)`}
                  icon={<FileSpreadsheet className="size-4" aria-hidden="true" />}
                  action={<Badge tone="neutral">{sheet.columns.length} columns</Badge>}
                />
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Column</th>
                        <th scope="col">Mapped field</th>
                        <th scope="col">Type</th>
                        <th scope="col" className="text-right">
                          Non-null
                        </th>
                        <th scope="col" className="text-right">
                          Nulls
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sheet.columns.map((col) => (
                        <tr key={col.name}>
                          <td className="text-xs font-semibold text-ink">{col.name}</td>
                          <td className="font-mono text-[11px] text-body">
                            {col.mapped_to ?? '—'}
                          </td>
                          <td>
                            <Badge tone={col.inferred_type === 'empty' ? 'warning' : 'outline'}>
                              {col.inferred_type}
                            </Badge>
                          </td>
                          <td className="text-right text-xs text-body tabular-nums">
                            {col.non_null}
                          </td>
                          <td className="text-right text-xs text-body tabular-nums">
                            {col.null_count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-teal" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-ink">
                  Indicators supported by the workbook
                </h2>
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-body">
                {validation.supported_indicators.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-teal" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="size-4 text-[#C2410C]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-ink">
                  Unavailable indicators (missing fields)
                </h2>
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-body">
                {validation.unsupported_indicators.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#C2410C]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Validation & capability log"
              description="Every data-quality warning, normalization note, and missing-capability flag reported by the loader."
              icon={<Database className="size-4" aria-hidden="true" />}
              action={
                <Badge tone="outline">
                  {filteredIssues.length} of {validation.issues.length} notes
                </Badge>
              }
            />
            <div className="grid gap-2.5 border-b border-line-soft p-4 sm:grid-cols-[1fr_180px]">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={issueQuery}
                  onChange={(event) => setIssueQuery(event.target.value)}
                  placeholder="Filter by code, worksheet, or message…"
                  aria-label="Filter validation issues"
                  className="field-control h-9 pl-8 text-xs"
                />
              </div>
              <select
                value={severityFilter}
                onChange={(event) =>
                  setSeverityFilter(event.target.value as 'all' | 'error' | 'warning' | 'info')
                }
                aria-label="Filter by severity"
                className="field-control h-9 text-xs"
              >
                <option value="all">All severities</option>
                <option value="error">Errors ({validation.summary.errors})</option>
                <option value="warning">Warnings ({validation.summary.warnings})</option>
                <option value="info">Info ({validation.summary.information})</option>
              </select>
            </div>

            {filteredIssues.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No matching validation notes"
                description="Clear the search or severity filter to inspect all workbook messages."
                action={{
                  label: 'Reset filters',
                  onClick: () => {
                    setIssueQuery('')
                    setSeverityFilter('all')
                  },
                }}
                compact
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {filteredIssues.map((issue, idx) => {
                  const Icon =
                    issue.severity === 'error'
                      ? CircleAlert
                      : issue.severity === 'warning'
                        ? TriangleAlert
                        : Info
                  const iconColor =
                    issue.severity === 'error'
                      ? 'text-[#B91C1C]'
                      : issue.severity === 'warning'
                        ? 'text-[#C2410C]'
                        : 'text-brand'
                  return (
                    <li key={`${issue.code}-${idx}`} className="flex items-start gap-3 px-5 py-3.5">
                      <Icon className={`mt-0.5 size-4 shrink-0 ${iconColor}`} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-ink">
                            {issue.code}
                          </span>
                          <Badge
                            tone={
                              issue.severity === 'error'
                                ? 'danger'
                                : issue.severity === 'warning'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {issue.severity}
                          </Badge>
                          {issue.sheet ? (
                            <span className="text-[10px] text-body">
                              {issue.sheet}
                              {issue.row ? ` · row ${issue.row}` : ''}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs leading-5 text-body">{issue.message}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </>
      ) : null}
    </div>
  )
}
