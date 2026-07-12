import type { MeasurementPoint } from '../types'
import { ALERT_STATES, STAGE_META, severityOf } from '../types'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export interface AlertLogRecord {
  timestamp: string
  stationId: string
  country: string
  hemisphere: string
  climate: string
  crop: string
  category: string
  stage: string
  stageDescription: string
  state: string
  severity: string
  temperatureCelsius: number
  optMin: number
  optMax: number
}

function toLogRecords(stations: MeasurementPoint[]): AlertLogRecord[] {
  return stations
    .filter((s) => ALERT_STATES.includes(s.currentState) && s.dominantStage && s.threshold)
    .map((s) => ({
      timestamp: s.lastReading.timestamp,
      stationId: s.id,
      country: s.country.name,
      hemisphere: s.country.hemisphere,
      climate: s.country.dominantClimate,
      crop: s.crop.name,
      category: s.crop.category,
      stage: s.dominantStage as string,
      stageDescription: STAGE_META[s.dominantStage!].description,
      state: s.currentState,
      severity: severityOf(s.currentState),
      temperatureCelsius: s.lastReading.valueCelsius,
      optMin: s.threshold!.tOptMin,
      optMax: s.threshold!.tOptMax,
    }))
}

export async function logAlerts(stations: MeasurementPoint[]): Promise<void> {
  const alerts = toLogRecords(stations)
  if (alerts.length === 0) return

  await fetch(`${BASE_URL}/api/alerts/log`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alerts }),
  })
}
