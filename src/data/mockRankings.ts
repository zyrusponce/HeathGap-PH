import type {
  CriterionMeta,
  PriorityClass,
  ScoreWeights,
  WeightPreset,
} from '../types/ranking'

export const rankingCriteria: CriterionMeta[] = [
  {
    id: 'accessGap',
    label: 'Access coverage gap',
    shortLabel: 'Access gap',
    description: 'Share of residents not covered by estimated facility service capacity.',
    whyItMatters: 'Directly reflects how much of the population remains outside modeled primary care capacity.',
    rawLabel: 'Coverage',
    howCalculated:
      'Coverage = covered population ÷ total population. Criterion score = 100 − coverage percentage.',
    defaultWeight: 30,
  },
  {
    id: 'facilityPressure',
    label: 'Facility availability',
    shortLabel: 'Facility pressure',
    description: 'Residents per listed facility, highlighting communities with few service points.',
    whyItMatters: 'Fewer facilities per resident can mean longer queues, crowding and higher travel burden.',
    rawLabel: 'Population per facility',
    howCalculated:
      'Population ÷ number of facilities. Scores scale linearly from 0 at 4,000 people per facility to 100 at 30,000 or more; no facility scores 100.',
    defaultWeight: 20,
  },
  {
    id: 'capacityDeficit',
    label: 'Service capacity deficit',
    shortLabel: 'Capacity deficit',
    description: 'Daily service capacity available for every 1,000 residents.',
    whyItMatters: 'A community may have facilities yet still lack enough daily service capacity for its population.',
    rawLabel: 'Capacity per 1,000',
    howCalculated:
      'Total daily capacity ÷ population × 1,000. A score of 0 means at least 4 daily consults per 1,000 residents; 100 means none.',
    defaultWeight: 20,
  },
  {
    id: 'isolation',
    label: 'Geographic isolation',
    shortLabel: 'Isolation',
    description: 'Road distance to the capitol with an adjustment for upland or coastal terrain.',
    whyItMatters: 'Remote communities face practical barriers even when a facility exists on paper.',
    rawLabel: 'Distance to capitol',
    howCalculated:
      'Distance ÷ 45 km (capped at 100), then adjusted +12 points for upland and +6 for coastal terrain. This is a proxy, not a travel-time estimate.',
    defaultWeight: 15,
  },
  {
    id: 'vulnerability',
    label: 'Vulnerable population share',
    shortLabel: 'Vulnerability',
    description: 'Estimated share of children under 5, adults 60+, and low-income households.',
    whyItMatters: 'These groups generally need more frequent primary care and face higher access barriers.',
    rawLabel: 'Vulnerable share',
    howCalculated:
      'Estimated vulnerable share ÷ 40% × 100, capped at 100. Values are synthetic demonstration estimates.',
    defaultWeight: 15,
  },
]

export const DEFAULT_WEIGHTS: ScoreWeights = {
  accessGap: 30,
  facilityPressure: 20,
  capacityDeficit: 20,
  isolation: 15,
  vulnerability: 15,
}

export const weightPresets: WeightPreset[] = [
  {
    id: 'balanced',
    label: 'Balanced',
    description: 'The default demonstration weighting across access, supply, geography and vulnerability.',
    weights: DEFAULT_WEIGHTS,
  },
  {
    id: 'access-first',
    label: 'Access-first',
    description: 'Prioritizes raw population coverage and capacity deficits over other factors.',
    weights: {
      accessGap: 40,
      facilityPressure: 15,
      capacityDeficit: 25,
      isolation: 10,
      vulnerability: 10,
    },
  },
  {
    id: 'equity',
    label: 'Equity-focused',
    description: 'Places more weight on vulnerable residents and remote communities.',
    weights: {
      accessGap: 20,
      facilityPressure: 10,
      capacityDeficit: 20,
      isolation: 15,
      vulnerability: 35,
    },
  },
  {
    id: 'infrastructure',
    label: 'Infrastructure-led',
    description: 'Emphasizes facility availability and service capacity for capital planning.',
    weights: {
      accessGap: 15,
      facilityPressure: 35,
      capacityDeficit: 30,
      isolation: 10,
      vulnerability: 10,
    },
  },
]

export const priorityClassMeta: Record<
  PriorityClass,
  { label: PriorityClass; color: string; background: string; description: string }
> = {
  Critical: {
    label: 'Critical',
    color: '#B91C1C',
    background: '#FEF2F2',
    description: 'Immediate review recommended in the demonstration model.',
  },
  High: {
    label: 'High',
    color: '#C2410C',
    background: '#FFF7ED',
    description: 'Strong candidate for nearer-term investment or capacity expansion.',
  },
  Moderate: {
    label: 'Moderate',
    color: '#A16207',
    background: '#FEFCE8',
    description: 'Monitor and address specific service gaps as resources permit.',
  },
  Low: {
    label: 'Low',
    color: '#15803D',
    background: '#F0FDF4',
    description: 'Lower relative priority under the current scoring weights.',
  },
}

export const CLASSIFICATION_THRESHOLDS: { classification: PriorityClass; minimum: number }[] = [
  { classification: 'Critical', minimum: 65 },
  { classification: 'High', minimum: 52 },
  { classification: 'Moderate', minimum: 38 },
  { classification: 'Low', minimum: 0 },
]

export const RANKING_DISCLAIMER =
  'Rankings are produced by a transparent demonstration model using synthetic data. They are not official government findings and should not be used for real budget decisions without validated datasets.'
