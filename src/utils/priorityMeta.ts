import type { BackendPriorityClass } from '../services/healthgapApi'

export const priorityClassMeta: Record<
  BackendPriorityClass,
  { label: BackendPriorityClass; color: string; background: string; description: string }
> = {
  Critical: {
    label: 'Critical',
    color: '#B91C1C',
    background: '#FEF2F2',
    description: 'Highest relative need (score ≥ 75) among covered Bulacan LGUs.',
  },
  High: {
    label: 'High',
    color: '#C2410C',
    background: '#FFF7ED',
    description: 'Strong candidate (score 50–74.9) for near-term public hospital investment.',
  },
  Moderate: {
    label: 'Moderate',
    color: '#A16207',
    background: '#FEFCE8',
    description: 'Moderate relative deficit (score 25–49.9) under current weights.',
  },
  Low: {
    label: 'Low',
    color: '#15803D',
    background: '#F0FDF4',
    description: 'Lower relative deficit (score < 25) compared with other covered LGUs.',
  },
}
