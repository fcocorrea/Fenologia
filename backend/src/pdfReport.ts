import PDFDocument from 'pdfkit'
import type { ReportEntry } from './reportService'
import { ALERT_STATE_META, STAGE_DESCRIPTIONS } from './types'

const COLOR = {
  brand: '#166534',
  brandLight: '#22a35f',
  cold: '#60a5fa',
  optimal: '#16a34a',
  hot: '#ef4444',
  ink: '#111827',
  gray: '#6b7280',
  grayLight: '#e5e7eb',
}

function formatDateEs(date: Date): string {
  return date.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })
}

function contentBox(doc: PDFKit.PDFDocument) {
  const x = doc.page.margins.left
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right
  return { x, width }
}

function drawCover(doc: PDFKit.PDFDocument, date: Date, entries: ReportEntry[]) {
  const { x, width } = contentBox(doc)
  const alertCount = entries.filter((e) => e.state !== 'OPTIMAL' && e.state !== 'NO_DATA').length

  doc.rect(0, 0, doc.page.width, 230).fill(COLOR.brand)
  doc
    .fillColor('#dcfce7')
    .fontSize(12)
    .font('Helvetica')
    .text('AGROFENOLOGÍA GLOBAL', x, 70, { width, characterSpacing: 2 })
  doc
    .fillColor('white')
    .font('Helvetica-Bold')
    .fontSize(38)
    .text('Informe Fenológico', x, 95, { width })
  doc
    .fillColor('#dcfce7')
    .font('Helvetica')
    .fontSize(13)
    .text('Estado climatológico diario por cultivo y ubicación', x, 150, { width })
  doc.fontSize(11).text(formatDateEs(date), x, 175, { width })

  doc.fillColor(COLOR.ink).font('Helvetica-Bold').fontSize(14).text('Resumen', x, 270)
  doc
    .font('Helvetica')
    .fontSize(11)
    .fillColor(COLOR.gray)
    .text(`${entries.length} estaciones monitoreadas · ${alertCount} en alerta térmica`, x, 292)

  doc.font('Helvetica-Bold').fontSize(11).fillColor(COLOR.ink).text('Leyenda del indicador térmico', x, 330)
  const legendY = 352
  const chip = (label: string, color: string, i: number) => {
    const cx = x + i * 105
    doc.rect(cx, legendY + 2, 10, 10).fill(color)
    doc.fillColor(COLOR.ink).font('Helvetica').fontSize(9).text(label, cx + 15, legendY, { width: 88 })
  }
  chip('Crítico frío', ALERT_STATE_META.CRITICAL_LOW.color, 0)
  chip('Frío anómalo', ALERT_STATE_META.WARNING_LOW.color, 1)
  chip('Óptimo', ALERT_STATE_META.OPTIMAL.color, 2)
  chip('Calor anómalo', ALERT_STATE_META.WARNING_HIGH.color, 3)
  chip('Calor crítico', ALERT_STATE_META.CRITICAL_HIGH.color, 4)

  doc.font('Helvetica-Bold').fontSize(11).fillColor(COLOR.ink).text('Cultivos incluidos en este informe', x, 390)
  const listTop = 412
  const colWidth = width / 2
  entries.forEach((entry, i) => {
    const col = Math.floor(i / 7)
    const row = i % 7
    const ex = x + col * colWidth
    const ey = listTop + row * 22
    doc.circle(ex + 4, ey + 5, 4).fill(ALERT_STATE_META[entry.state].color)
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(COLOR.ink)
      .text(`${entry.station.crop.name} — ${entry.station.country.name}`, ex + 14, ey, {
        width: colWidth - 20,
        height: 12,
        ellipsis: true,
      })
  })

  doc
    .fontSize(9)
    .fillColor(COLOR.gray)
    .text(`Generado automáticamente el ${date.toLocaleString('es-CL')}`, x, doc.page.height - 70, { width })
}

function drawSummaryTable(doc: PDFKit.PDFDocument, entries: ReportEntry[]) {
  doc.addPage()
  const { x, width } = contentBox(doc)
  doc.font('Helvetica-Bold').fontSize(18).fillColor(COLOR.ink).text('Resumen general', x, doc.y)
  doc.moveDown(0.8)

  const cols = [
    { label: 'Cultivo', w: 0.22 },
    { label: 'Ubicación', w: 0.17 },
    { label: 'Etapa', w: 0.29 },
    { label: 'Temp.', w: 0.12 },
    { label: 'Estado', w: 0.2 },
  ].map((c) => ({ ...c, w: c.w * width }))

  const rowHeight = 24
  let y = doc.y

  const drawRow = (cells: string[], opts: { header?: boolean; stripColor?: string } = {}) => {
    if (y + rowHeight > doc.page.height - doc.page.margins.bottom) {
      doc.addPage()
      y = doc.page.margins.top
    }
    if (opts.stripColor) doc.rect(x, y, 3, rowHeight).fill(opts.stripColor)
    doc
      .font(opts.header ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(9.5)
      .fillColor(opts.header ? COLOR.ink : '#374151')
    let cx = x + 8
    cells.forEach((text, i) => {
      doc.text(text, cx, y + 7, { width: cols[i].w - 8, height: 12, ellipsis: true })
      cx += cols[i].w
    })
    doc
      .moveTo(x, y + rowHeight)
      .lineTo(x + width, y + rowHeight)
      .strokeColor(COLOR.grayLight)
      .lineWidth(0.5)
      .stroke()
    y += rowHeight
  }

  drawRow(cols.map((c) => c.label), { header: true })

  for (const entry of entries) {
    const stage = entry.station.dominantStage
      ? `${STAGE_DESCRIPTIONS[entry.station.dominantStage]} (${entry.station.dominantStage})`
      : 'Fuera de temporada'
    const temp = entry.temperatureCelsius !== null ? `${entry.temperatureCelsius}°C` : 's/d'
    drawRow(
      [
        entry.station.crop.name,
        entry.station.country.name,
        stage,
        temp,
        ALERT_STATE_META[entry.state].label,
      ],
      { stripColor: ALERT_STATE_META[entry.state].color },
    )
  }
}

function drawGauge(
  doc: PDFKit.PDFDocument,
  originX: number,
  y: number,
  width: number,
  threshold: NonNullable<ReportEntry['threshold']>,
  temp: number,
) {
  const { tCritMin, tOptMin, tOptMax, tCritMax } = threshold
  const range = tCritMax - tCritMin || 1
  const toW = (a: number, b: number) => ((b - a) / range) * width
  const height = 14

  let cx = originX
  const coldW = toW(tCritMin, tOptMin)
  const optW = toW(tOptMin, tOptMax)
  const hotW = toW(tOptMax, tCritMax)
  doc.rect(cx, y, coldW, height).fill(COLOR.cold)
  cx += coldW
  doc.rect(cx, y, optW, height).fill(COLOR.optimal)
  cx += optW
  doc.rect(cx, y, hotW, height).fill(COLOR.hot)

  const pct = Math.min(1, Math.max(0, (temp - tCritMin) / range))
  const markerX = originX + pct * width
  doc.rect(markerX - 1.5, y - 4, 3, height + 8).fill(COLOR.ink)

  const ticks: Array<[number, string]> = [
    [0, `${tCritMin}°C`],
    [toW(tCritMin, tOptMin), `${tOptMin}°C`],
    [width, `${tCritMax}°C`],
    [width - toW(tOptMax, tCritMax), `${tOptMax}°C`],
  ]
  doc.font('Helvetica').fontSize(8).fillColor(COLOR.gray)
  for (const [offset, label] of ticks) {
    doc.text(label, originX + offset - 20, y + height + 6, { width: 40, align: 'center' })
  }
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(COLOR.ink)
    .text(`${temp}°C`, originX + pct * width - 20, y - 16, { width: 40, align: 'center' })
}

function drawStationPage(doc: PDFKit.PDFDocument, entry: ReportEntry, index: number, total: number) {
  doc.addPage()
  const { x, width } = contentBox(doc)
  const meta = ALERT_STATE_META[entry.state]

  doc.rect(0, 0, doc.page.width, 8).fill(meta.color)

  doc.font('Helvetica').fontSize(9).fillColor(COLOR.gray).text(`Estación ${entry.station.id} · ${index + 1} de ${total}`, x, 30)
  doc.font('Helvetica-Bold').fontSize(22).fillColor(COLOR.ink).text(entry.station.crop.name, x, 46)
  doc.font('Helvetica').fontSize(11).fillColor(COLOR.gray).text(entry.station.crop.category, x, 74)

  const badgeText = meta.label
  doc.font('Helvetica-Bold').fontSize(10)
  const badgeWidth = doc.widthOfString(badgeText) + 20
  doc.roundedRect(doc.page.width - doc.page.margins.right - badgeWidth, 46, badgeWidth, 22, 11).fill(meta.color)
  doc
    .fillColor('white')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(badgeText, doc.page.width - doc.page.margins.right - badgeWidth, 53, { width: badgeWidth, align: 'center' })

  let y = 105
  doc
    .moveTo(x, y)
    .lineTo(x + width, y)
    .strokeColor(COLOR.grayLight)
    .lineWidth(1)
    .stroke()
  y += 20

  const field = (label: string, value: string) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOR.gray).text(label.toUpperCase(), x, y, { characterSpacing: 0.5 })
    doc.font('Helvetica').fontSize(12).fillColor(COLOR.ink).text(value, x, y + 13)
    y += 40
  }

  field('Ubicación', `${entry.station.country.name} · Hemisferio ${entry.station.country.hemisphere} · ${entry.station.country.dominantClimate}`)
  field(
    'Etapa fenológica actual',
    entry.station.dominantStage
      ? `${STAGE_DESCRIPTIONS[entry.station.dominantStage]} (${entry.station.dominantStage})`
      : 'Fuera de temporada — sin etapas activas',
  )
  field(
    'Temperatura actual',
    entry.temperatureCelsius !== null
      ? `${entry.temperatureCelsius}°C${entry.fetchedAt ? ` · lectura ${new Date(entry.fetchedAt).toLocaleString('es-CL')}` : ''}`
      : 'Sin datos disponibles',
  )

  y += 10
  doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOR.gray).text('RANGO TÉRMICO ACEPTABLE', x, y, { characterSpacing: 0.5 })
  y += 22
  if (entry.threshold && entry.temperatureCelsius !== null) {
    drawGauge(doc, x, y, width, entry.threshold, entry.temperatureCelsius)
    y += 55
  } else {
    doc.font('Helvetica').fontSize(11).fillColor(COLOR.gray).text('Sin rango térmico definido (fuera de temporada)', x, y)
    y += 40
  }

  y += 20
  field('Prioridad del cultivo', entry.station.crop.priority)
  field(
    'Etapas activas',
    entry.station.activeStages.length > 0
      ? entry.station.activeStages.map((s) => STAGE_DESCRIPTIONS[s]).join(', ')
      : 'Ninguna',
  )
  field('Coordenadas', `${entry.station.lat.toFixed(4)}°, ${entry.station.lon.toFixed(4)}°`)
}

export function generateReportPdf(date: Date, entries: ReportEntry[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true })
    const chunks: Buffer[] = []
    doc.on('data', (chunk) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    drawCover(doc, date, entries)
    drawSummaryTable(doc, entries)
    entries.forEach((entry, i) => drawStationPage(doc, entry, i, entries.length))

    const range = doc.bufferedPageRange()
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i)
      const { x, width } = contentBox(doc)
      // ponytail: text inside the bottom margin box would otherwise trip pdfkit's
      // auto page-break (it checks against margins.bottom), silently doubling the
      // document with blank footer-only pages. Zero the margin just for this draw.
      const bottomMargin = doc.page.margins.bottom
      doc.page.margins.bottom = 0
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(COLOR.gray)
        .text(`Informe Fenológico · Página ${i + 1} de ${range.count}`, x, doc.page.height - 35, {
          width,
          align: 'center',
        })
      doc.page.margins.bottom = bottomMargin
    }

    doc.end()
  })
}
