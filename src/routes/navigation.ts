import {
  ChartColumn,
  Database,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  ListOrdered,
  Map,
  type LucideIcon,
} from 'lucide-react'

export interface NavigationItem {
  href: string
  label: string
  shortDescription: string
  group: 'Analysis' | 'Decision tools' | 'Reference'
  icon: LucideIcon
}

export const navigation: NavigationItem[] = [
  {
    href: '/',
    label: 'Overview',
    shortDescription: 'Provincial healthcare access summary',
    group: 'Analysis',
    icon: LayoutDashboard,
  },
  {
    href: '/healthcare-map',
    label: 'Healthcare Map',
    shortDescription: 'Facility locations and community context',
    group: 'Analysis',
    icon: Map,
  },
  {
    href: '/gap-analysis',
    label: 'Gap Analysis',
    shortDescription: 'Demand, supply and coverage comparison',
    group: 'Analysis',
    icon: ChartColumn,
  },
  {
    href: '/priority-ranking',
    label: 'Priority Ranking',
    shortDescription: 'Explainable community prioritization',
    group: 'Decision tools',
    icon: ListOrdered,
  },
  {
    href: '/scenario-planning',
    label: 'Scenario Planning',
    shortDescription: 'Simulate facility investments',
    group: 'Decision tools',
    icon: GitCompareArrows,
  },
  {
    href: '/reports',
    label: 'Reports',
    shortDescription: 'Generate and export briefings',
    group: 'Decision tools',
    icon: FileText,
  },
  {
    href: '/data-sources',
    label: 'Data Sources',
    shortDescription: 'Dataset catalog and limitations',
    group: 'Reference',
    icon: Database,
  },
]

export const navigationGroups: NavigationItem['group'][] = [
  'Analysis',
  'Decision tools',
  'Reference',
]

export function getNavigationItem(pathname: string): NavigationItem | undefined {
  return [...navigation]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => (item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)))
}
