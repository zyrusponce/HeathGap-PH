export const chartColors = {
  brand: '#18505F',
  teal: '#2E7D46',
  amber: '#B45309',
  slate: '#64748B',
  danger: '#B91C1C',
  orange: '#C2410C',
  grid: '#E2E8F0',
  axis: '#64748B',
  soft: '#F1F5F9',
}

export const tooltipStyle = {
  border: '1px solid #E2E8F0',
  borderRadius: '10px',
  boxShadow: '0 8px 24px -12px rgba(15, 23, 42, 0.22)',
  fontSize: '12px',
  padding: '8px 10px',
  backgroundColor: '#FFFFFF',
  color: '#0F172A',
}

export const tooltipLabelStyle = {
  color: '#0F172A',
  fontWeight: 600,
  marginBottom: 2,
}

export const tooltipItemStyle = {
  color: '#475569',
  fontSize: 11,
}

export const axisTickStyle = {
  fill: '#64748B',
  fontSize: 11,
}

export function coverageColor(value: number): string {
  if (value < 50) return chartColors.danger
  if (value < 70) return chartColors.orange
  if (value < 85) return chartColors.amber
  return chartColors.teal
}
