import { jsPDF } from 'jspdf'
import { priorityClassMeta } from './priorityMeta'
import type { ReportContent } from '../types/report'

const COLORS = {
  ink: [15, 23, 42] as const,
  body: [71, 85, 105] as const,
  brand: [24, 80, 95] as const,
  teal: [46, 125, 70] as const,
  line: [226, 232, 240] as const,
  soft: [241, 245, 249] as const,
  white: [255, 255, 255] as const,
  warning: [180, 83, 9] as const,
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '')
  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ]
}

export function exportReportPdf(content: ReportContent): void {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 15
  const contentWidth = pageWidth - margin * 2
  let y = 0

  pdf.setProperties({
    title: `${content.title} — HealthGap PH`,
    subject: content.subtitle,
    author: 'HealthGap PH Bulacan DSS prototype',
    creator: 'HealthGap PH',
  })

  function setTextColor(color: readonly [number, number, number]) {
    pdf.setTextColor(color[0], color[1], color[2])
  }

  function setFillColor(color: readonly [number, number, number]) {
    pdf.setFillColor(color[0], color[1], color[2])
  }

  function setDrawColor(color: readonly [number, number, number]) {
    pdf.setDrawColor(color[0], color[1], color[2])
  }

  function addPage() {
    pdf.addPage()
    y = margin + 4
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7)
    setTextColor(COLORS.body)
    pdf.text('HealthGap PH · Bulacan workbook report', margin, margin - 3)
    setDrawColor(COLORS.line)
    pdf.setLineWidth(0.2)
    pdf.line(margin, margin, pageWidth - margin, margin + 1)
  }

  function ensureSpace(height: number) {
    if (y + height > pageHeight - 18) addPage()
  }

  function paragraph(text: string, size = 9, gapAfter = 3) {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(size)
    setTextColor(COLORS.body)
    const lines = pdf.splitTextToSize(text, contentWidth)
    ensureSpace(lines.length * (size * 0.42) + gapAfter)
    pdf.text(lines, margin, y)
    y += lines.length * (size * 0.42) + gapAfter
  }

  function heading(text: string) {
    ensureSpace(14)
    y += 3
    setFillColor(COLORS.brand)
    pdf.rect(margin, y - 3.5, 2.2, 4.5, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10.5)
    setTextColor(COLORS.ink)
    pdf.text(text, margin + 4.5, y)
    y += 6
  }

  function bulletList(items: string[]) {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8.6)
    setTextColor(COLORS.body)
    for (const item of items) {
      const lines = pdf.splitTextToSize(item, contentWidth - 5)
      ensureSpace(lines.length * 3.8 + 2.2)
      setFillColor(COLORS.teal)
      pdf.circle(margin + 1.2, y - 0.9, 0.7, 'F')
      pdf.text(lines, margin + 5, y)
      y += lines.length * 3.8 + 1.6
    }
    y += 1
  }

  // Cover header
  setFillColor(COLORS.brand)
  pdf.rect(0, 0, pageWidth, 37, 'F')
  setFillColor(COLORS.teal)
  pdf.rect(0, 37, pageWidth, 1.4, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(16)
  setTextColor(COLORS.white)
  pdf.text('HealthGap', margin, 15)
  pdf.setFontSize(8.5)
  pdf.setFont('helvetica', 'normal')
  pdf.text('PH', margin + 27.5, 14.5)
  pdf.setFontSize(7.5)
  pdf.text('HEALTHCARE ACCESS DECISION SUPPORT', margin, 22)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(8)
  pdf.text(content.title, pageWidth - margin, 15, { align: 'right' })
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7)
  pdf.text('BULACAN WORKBOOK BRIEFING', pageWidth - margin, 21, { align: 'right' })

  y = 48
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(17)
  setTextColor(COLORS.ink)
  const titleLines = pdf.splitTextToSize(content.title, contentWidth)
  pdf.text(titleLines, margin, y)
  y += titleLines.length * 6.5

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9.5)
  setTextColor(COLORS.body)
  pdf.text(content.subtitle, margin, y)
  y += 6

  setFillColor(COLORS.soft)
  pdf.roundedRect(margin, y, contentWidth, 12, 1.5, 1.5, 'F')
  pdf.setFontSize(7.8)
  setTextColor(COLORS.body)
  pdf.text(`Scope: ${content.scopeLabel}`, margin + 3, y + 4.8)
  pdf.text(`Generated: ${content.generatedAt}`, margin + 3, y + 9.2)
  pdf.text('Excel workbook source · not an official government report', pageWidth - margin - 3, y + 7, {
    align: 'right',
  })
  y += 18

  heading('Executive summary')
  paragraph(content.executiveSummary, 9, 4)

  heading('Key indicators')
  const kpiGap = 3
  const kpiWidth = (contentWidth - kpiGap * 3) / 4
  const kpiHeight = 20
  ensureSpace(kpiHeight + 4)
  content.kpis.slice(0, 4).forEach((kpi, index) => {
    const x = margin + index * (kpiWidth + kpiGap)
    setFillColor(COLORS.soft)
    pdf.roundedRect(x, y, kpiWidth, kpiHeight, 1.5, 1.5, 'F')
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(6.5)
    setTextColor(COLORS.body)
    const labelLines = pdf.splitTextToSize(kpi.label.toUpperCase(), kpiWidth - 4)
    pdf.text(labelLines.slice(0, 2), x + 2, y + 4)
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(13)
    setTextColor(COLORS.ink)
    pdf.text(kpi.value, x + 2, y + 12)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(6.2)
    setTextColor(COLORS.body)
    const noteLines = pdf.splitTextToSize(kpi.note, kpiWidth - 4)
    pdf.text(noteLines.slice(0, 2), x + 2, y + 16)
  })
  y += kpiHeight + 7

  heading(content.chart.title)
  const chartData = content.chart.data.slice(0, 10)
  const maxValue = Math.max(
    content.chart.unit === '%' ? 100 : 1,
    ...chartData.map((entry) => entry.value),
  )
  const chartRowHeight = 7
  ensureSpace(chartData.length * chartRowHeight + 4)
  chartData.forEach((entry) => {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7.2)
    setTextColor(COLORS.body)
    const label = pdf.splitTextToSize(entry.name, 42)[0] ?? ''
    pdf.text(label, margin, y + 3)
    const barX = margin + 46
    const barWidth = contentWidth - 66
    setFillColor(COLORS.soft)
    pdf.roundedRect(barX, y, barWidth, 3.2, 1, 1, 'F')
    const fillWidth = Math.max(1, (entry.value / maxValue) * barWidth)
    setFillColor(COLORS.teal)
    pdf.roundedRect(barX, y, fillWidth, 3.2, 1, 1, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(7)
    setTextColor(COLORS.ink)
    pdf.text(`${entry.value}${content.chart.unit}`, pageWidth - margin, y + 2.7, { align: 'right' })
    y += chartRowHeight
  })
  y += 3

  heading(content.tableTitle)
  const tableColumns = [
    { label: 'Community / area', width: 68, align: 'left' as const },
    { label: 'Population', width: 30, align: 'right' as const },
    { label: 'Facilities', width: 21, align: 'right' as const },
    { label: 'Coverage', width: 28, align: 'right' as const },
    { label: 'Priority', width: 33, align: 'left' as const },
  ]
  const rowHeight = 7.2

  function drawTableHeader() {
    setFillColor(COLORS.soft)
    pdf.rect(margin, y, contentWidth, 7, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(6.4)
    setTextColor(COLORS.body)
    let x = margin + 2
    tableColumns.forEach((column) => {
      pdf.text(
        column.label.toUpperCase(),
        column.align === 'right' ? x + column.width - 4 : x,
        y + 4.5,
        column.align === 'right' ? { align: 'right' } : undefined,
      )
      x += column.width
    })
    y += 7
  }

  ensureSpace(rowHeight + 8)
  drawTableHeader()
  content.table.slice(0, 12).forEach((row, index) => {
    if (y + rowHeight > pageHeight - 18) {
      addPage()
      drawTableHeader()
    }
    if (index % 2 === 0) {
      setFillColor([248, 250, 252])
      pdf.rect(margin, y, contentWidth, rowHeight, 'F')
    }
    const values = [row.label, row.population, row.facilities, row.coverage, row.priority]
    let x = margin + 2
    values.forEach((value, columnIndex) => {
      const column = tableColumns[columnIndex]
      const isPriority = columnIndex === 4
      pdf.setFont('helvetica', isPriority ? 'bold' : 'normal')
      pdf.setFontSize(7)
      if (isPriority && value !== '—') {
        const meta = priorityClassMeta[value as keyof typeof priorityClassMeta]
        if (meta) {
          const rgb = hexToRgb(meta.color)
          pdf.setTextColor(rgb[0], rgb[1], rgb[2])
        } else {
          setTextColor(COLORS.body)
        }
      } else {
        setTextColor(COLORS.body)
      }
      const text = pdf.splitTextToSize(String(value), column.width - 4)[0] ?? ''
      pdf.text(text, column.align === 'right' ? x + column.width - 4 : x, y + 4.6, column.align === 'right' ? { align: 'right' } : undefined)
      x += column.width
    })
    setDrawColor(COLORS.line)
    pdf.setLineWidth(0.1)
    pdf.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight)
    y += rowHeight
  })
  y += 4

  heading('Key findings')
  bulletList(content.findings)

  heading('Recommendations')
  bulletList(content.recommendations)

  heading('Data sources')
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7.6)
  setTextColor(COLORS.body)
  content.sources.forEach((source, index) => {
    const lines = pdf.splitTextToSize(`${index + 1}. ${source}`, contentWidth - 4)
    ensureSpace(lines.length * 3.4 + 1.5)
    pdf.text(lines, margin + 1, y)
    y += lines.length * 3.4 + 1.2
  })
  y += 4

  heading('Limitations')
  bulletList(content.limitations)

  ensureSpace(22)
  setFillColor([254, 242, 242])
  pdf.roundedRect(margin, y, contentWidth, 17, 1.5, 1.5, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(7.2)
  pdf.setTextColor(185, 28, 28)
  pdf.text('IMPORTANT', margin + 3, y + 4.5)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(7)
  setTextColor(COLORS.body)
  const disclaimer = pdf.splitTextToSize(
    'This briefing was generated from the Bulacan Public Hospitals and LGU Population Excel workbook for decision-support prototyping. Verify figures against official PSA, DOH, and LGU records before policy or budget decisions.',
    contentWidth - 6,
  )
  pdf.text(disclaimer, margin + 3, y + 8)
  y += 21

  const pageCount = pdf.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page)
    setDrawColor(COLORS.line)
    pdf.setLineWidth(0.2)
    pdf.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(6.5)
    setTextColor(COLORS.body)
    pdf.text('HealthGap PH · Bulacan DSS prototype · Excel workbook source', margin, pageHeight - 7.5)
    pdf.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 7.5, { align: 'right' })
  }

  const slug = content.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  pdf.save(`healthgap-ph_${slug}_${new Date().toISOString().slice(0, 10)}.pdf`)
}
