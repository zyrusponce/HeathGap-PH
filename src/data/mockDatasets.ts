import type { DataSetMeta, DatasetStatus } from '../types/dataset'

export const datasetStatusMeta: Record<
  DatasetStatus,
  { label: DatasetStatus; color: string; background: string; description: string }
> = {
  Available: {
    label: 'Available',
    color: '#15803D',
    background: '#F0FDF4',
    description: 'A synthetic snapshot is loaded in this prototype for interface demonstration.',
  },
  'Pending Integration': {
    label: 'Pending Integration',
    color: '#A16207',
    background: '#FEFCE8',
    description: 'No live connection exists yet; this dataset is planned for a future backend integration.',
  },
  'Requires Validation': {
    label: 'Requires Validation',
    color: '#C2410C',
    background: '#FFF7ED',
    description: 'Demonstration fields need review against an authoritative source before analytical use.',
  },
}

export const mockDatasets: DataSetMeta[] = [
  {
    id: 'psa-population',
    name: 'Community population estimates',
    organization: 'Philippine Statistics Authority (PSA)',
    coverage: 'Lalawigan ng Silangan · 18 demonstration communities',
    lastUpdated: '12 Nov 2025',
    status: 'Available',
    description:
      'Synthetic barangay-level population and household counts prepared to mirror the structure of PSA population tables.',
    records: '18 community rows',
    format: 'CSV / JSON',
    updateCadence: 'Annual or census release',
    fields: ['community_id', 'municipality', 'population', 'households', 'puroks'],
    notes: 'Values are fabricated for demonstration and must be replaced with an official PSA extract.',
  },
  {
    id: 'doh-facilities',
    name: 'Health facility registry extract',
    organization: 'Department of Health (DOH)',
    coverage: 'Lalawigan ng Silangan · 29 demonstration facilities',
    lastUpdated: '04 Jan 2026',
    status: 'Available',
    description:
      'Synthetic facility records modeled on a DOH facility registry, including type, location, services and demonstration capacity.',
    records: '29 facility rows',
    format: 'CSV / GeoJSON',
    updateCadence: 'Quarterly',
    fields: ['facility_id', 'name', 'facility_type', 'community_id', 'services', 'coordinates'],
    notes: 'Coordinates are approximate offsets and are not verified locations of real facilities.',
  },
  {
    id: 'lgu-boundaries',
    name: 'Administrative boundaries',
    organization: 'Provincial Planning and Development Office',
    coverage: 'Lalawigan ng Silangan · municipal and community outlines',
    lastUpdated: '18 Sep 2025',
    status: 'Requires Validation',
    description:
      'Generalized demonstration boundaries used for map context. Official PSGC codes and survey boundaries are not yet attached.',
    records: '6 municipal groups · 18 community circles',
    format: 'GeoJSON (planned)',
    updateCadence: 'As officially released',
    fields: ['psgc_code', 'name', 'level', 'geometry'],
    notes: 'Current map boundaries are schematic circles, not legal or cadastral boundaries.',
  },
  {
    id: 'facility-capacity',
    name: 'Primary care service capacity',
    organization: 'Provincial Health Office',
    coverage: '29 demonstration facilities',
    lastUpdated: '22 Dec 2025',
    status: 'Requires Validation',
    description:
      'Illustrative daily outpatient capacity, operating days and service availability used to estimate modeled coverage.',
    records: '29 capacity records',
    format: 'CSV',
    updateCadence: 'Semi-annual',
    fields: ['facility_id', 'daily_capacity', 'operating_days', 'services', 'status'],
    notes: 'Capacity values are planning assumptions, not reported utilization or staffing data.',
  },
  {
    id: 'doh-bhs',
    name: 'Barangay health station directory',
    organization: 'Department of Health (DOH)',
    coverage: 'Barangay-level station listings',
    lastUpdated: 'Not yet integrated',
    status: 'Pending Integration',
    description:
      'Planned integration for an authoritative barangay health station directory, staffing counts and service packages.',
    records: 'Not loaded',
    format: 'API (planned)',
    updateCadence: 'Quarterly',
    fields: ['station_id', 'barangay', 'staffing', 'service_package'],
    notes: 'No live API connection has been configured in this frontend-only prototype.',
  },
  {
    id: 'referral-records',
    name: 'Referral and service utilization',
    organization: 'Provincial Health Office',
    coverage: 'All demonstration facilities',
    lastUpdated: '30 Nov 2025',
    status: 'Requires Validation',
    description:
      'Synthetic referral volumes intended to show how utilization data could refine capacity estimates in a later release.',
    records: '1,240 demonstration encounters',
    format: 'Aggregated CSV',
    updateCadence: 'Monthly',
    fields: ['facility_id', 'service', 'encounters', 'referrals', 'period'],
    notes: 'These encounter counts are fabricated and are not used in the current coverage model.',
  },
]

export const datasetPrinciples = [
  'This catalog is a demonstration. No dataset here is connected to a live PSA, DOH or LGU system.',
  'Status “Available” means a synthetic snapshot is loaded in the frontend only.',
  'Real integration will move through a FastAPI service and a Supabase PostgreSQL/PostGIS store.',
  'Every production report must cite the specific dataset version and validation date used.',
]
