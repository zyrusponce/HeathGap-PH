export type DatasetStatus = 'Available' | 'Pending Integration' | 'Requires Validation'

export interface DataSetMeta {
  id: string
  name: string
  organization: string
  coverage: string
  lastUpdated: string
  status: DatasetStatus
  description: string
  records: string
  format: string
  updateCadence: string
  fields: string[]
  notes: string
}
