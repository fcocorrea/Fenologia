import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateReportPdf } from './pdfReport'
import { STATIONS } from './stations.data'
import { InMemoryThermalThresholdRepository, type ThermalThresholdRepository } from './thermalThresholdRepository'
import { THERMAL_THRESHOLD_SEED } from './thermalThresholds.data'
import type { AlertState, Station, ThermalThresholdLookup } from './types'
import { fetchCurrentTemperature } from './weather'
import { sendReportEmail } from './mailer'

export interface ReportEntry {
  station: Station
  temperatureCelsius: number | null
  fetchedAt: string | null
  state: AlertState
  threshold: ThermalThresholdLookup | null
}

function classifyTemperature(temp: number | null, threshold: ThermalThresholdLookup | null): AlertState {
  if (temp === null || !threshold) return 'NO_DATA'
  if (temp < threshold.tCritMin) return 'CRITICAL_LOW'
  if (temp < threshold.tOptMin) return 'WARNING_LOW'
  if (temp > threshold.tCritMax) return 'CRITICAL_HIGH'
  if (temp > threshold.tOptMax) return 'WARNING_HIGH'
  return 'OPTIMAL'
}

export async function gatherReportEntries(
  stations: Station[] = STATIONS,
  repository: ThermalThresholdRepository = new InMemoryThermalThresholdRepository(THERMAL_THRESHOLD_SEED),
): Promise<ReportEntry[]> {
  const readings = await Promise.allSettled(stations.map((s) => fetchCurrentTemperature(s.lat, s.lon)))

  return stations.map((station, i) => {
    const reading = readings[i]
    const temperatureCelsius = reading.status === 'fulfilled' ? Math.round(reading.value.temperatureCelsius * 10) / 10 : null
    const fetchedAt = reading.status === 'fulfilled' ? reading.value.fetchedAt : null

    const threshold = station.dominantStage
      ? repository.get(station.crop.phenologyModel, station.dominantStage, station.country.id)
      : null

    return {
      station,
      temperatureCelsius,
      fetchedAt,
      state: classifyTemperature(temperatureCelsius, threshold),
      threshold,
    }
  })
}

const REPORTS_DIR = join(process.cwd(), 'data', 'reports')

function reportFileName(date: Date): string {
  const iso = date.toISOString().slice(0, 10)
  return `informe-fenologico-${iso}.pdf`
}

export async function runDailyReport(date: Date = new Date()): Promise<{ path: string; stationCount: number }> {
  const entries = await gatherReportEntries()
  const pdfBuffer = await generateReportPdf(date, entries)

  mkdirSync(REPORTS_DIR, { recursive: true })
  const path = join(REPORTS_DIR, reportFileName(date))
  writeFileSync(path, pdfBuffer)

  await sendReportEmail(pdfBuffer, reportFileName(date), date)

  return { path, stationCount: entries.length }
}
