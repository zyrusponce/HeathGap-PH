import type { PopulationBreakdown } from '../types/community'
import { DEMO_PROVINCE, mockCommunities } from './mockCommunities'

export const populationBreakdown: PopulationBreakdown[] = [
  { label: 'Under 5', value: 29714, share: 0.098 },
  { label: '5–14', value: 56395, share: 0.186 },
  { label: '15–59', value: 189197, share: 0.624 },
  { label: '60 and over', value: 27894, share: 0.092 },
]

export const provinceProfile = {
  name: DEMO_PROVINCE.name,
  shortName: DEMO_PROVINCE.shortName,
  region: DEMO_PROVINCE.region,
  capital: DEMO_PROVINCE.capital,
  landAreaKm2: 1284,
  congressionalDistricts: 1,
  municipalities: DEMO_PROVINCE.municipalityCount,
  communities: DEMO_PROVINCE.communityCount,
  population: DEMO_PROVINCE.totalPopulation,
  households: mockCommunities.reduce((sum, community) => sum + community.households, 0),
  populationYear: 2025,
  referenceDate: '31 December 2025',
} as const

export const coverageAssumptions = {
  visitsPerPersonPerYear: 2.4,
  serviceDaysPerYear: 300,
  targetDailyConsultsPerThousand: 4,
  facilityPressureFloor: 4000,
  facilityPressureCeiling: 30000,
  isolationReferenceKm: 45,
  vulnerabilityReference: 0.4,
  underservedThresholdPct: 70,
} as const

export const methodologyNotes = [
  'Coverage is estimated as facility daily capacity × service days ÷ assumed annual visits per person.',
  'The model assumes 2.4 primary care visits per person per year and 300 service days per facility per year.',
  'Communities with facilities still show limited access when estimated service capacity is below demand.',
  'Population in a community with no listed facility is counted as having no nearby healthcare access.',
  'Geographic isolation uses road distance to the provincial capitol plus a terrain adjustment; it is not a travel-time estimate.',
] as const

export const DATA_DISCLAIMER =
  'All communities, facility records, coordinates and statistics in this prototype are synthetic demonstration data. They do not represent verified Philippine healthcare facilities or official government findings.'
