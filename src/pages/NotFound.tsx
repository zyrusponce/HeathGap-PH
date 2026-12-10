import { Link } from 'react-router-dom'
import { ChartColumn, Compass, Database, FileText, LayoutDashboard, SearchX } from 'lucide-react'
import { buttonStyles } from '../components/common/Button'
import { Card } from '../components/common/Card'

const quickLinks = [
  {
    href: '/',
    label: 'Overview',
    description: 'Provincial access summary and generated insights.',
    icon: LayoutDashboard,
  },
  {
    href: '/gap-analysis',
    label: 'Gap analysis',
    description: 'Compare population demand with listed facility supply.',
    icon: ChartColumn,
  },
  {
    href: '/reports',
    label: 'Reports',
    description: 'Build and export a demonstration briefing.',
    icon: FileText,
  },
  {
    href: '/data-sources',
    label: 'Data sources',
    description: 'Review the synthetic dataset catalog and limits.',
    icon: Database,
  },
]

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[62vh] max-w-3xl flex-col items-center justify-center py-8 text-center">
      <span className="grid size-14 place-items-center rounded-2xl border border-line-soft bg-surface text-brand shadow-card">
        <SearchX className="size-6" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <p className="eyebrow mt-5">404 · View not found</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        This workspace view does not exist
      </h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-body">
        The address may be mistyped, or the view may not be part of this demonstration prototype.
        Return to the overview or jump to one of the analysis workspaces below.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Link to="/" className={buttonStyles({ variant: 'primary' })}>
          <Compass className="size-4" aria-hidden="true" />
          Back to overview
        </Link>
        <Link to="/data-sources" className={buttonStyles({ variant: 'secondary' })}>
          <Database className="size-4" aria-hidden="true" />
          Review data sources
        </Link>
      </div>

      <Card className="mt-8 w-full">
        <div className="grid divide-y divide-line-soft sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {quickLinks.map((link) => {
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                to={link.href}
                className="flex items-start gap-3 px-4 py-3.5 text-left transition hover:bg-soft/70"
              >
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-soft text-brand">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-ink">{link.label}</span>
                  <span className="mt-0.5 block text-[10px] leading-4 text-body">
                    {link.description}
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      </Card>

      <p className="mt-5 text-[10px] text-body">
        HealthGap PH is a frontend demonstration prototype with synthetic data.
      </p>
    </div>
  )
}
