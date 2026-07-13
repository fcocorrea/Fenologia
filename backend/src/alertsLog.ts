import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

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

const CSV_PATH = join(process.cwd(), 'data', 'alerts_log.csv')
const UTF8_BOM = String.fromCharCode(0xfeff)

const COLUMNS = [
  'timestamp',
  'estacion_id',
  'pais',
  'hemisferio',
  'clima',
  'cultivo',
  'categoria',
  'etapa',
  'etapa_descripcion',
  'estado_climatico',
  'severidad',
  'temperatura_c',
  'opt_min_c',
  'opt_max_c',
] as const

function escapeCsv(value: string | number): string {
  const str = String(value)
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

function toRow(record: AlertLogRecord): string {
  return [
    record.timestamp,
    record.stationId,
    record.country,
    record.hemisphere,
    record.climate,
    record.crop,
    record.category,
    record.stage,
    record.stageDescription,
    record.state,
    record.severity,
    record.temperatureCelsius,
    record.optMin,
    record.optMax,
  ]
    .map(escapeCsv)
    .join(',')
}

// ponytail: dedupe key deliberately excludes timestamp/temperature so a repeated
// refresh of the same ongoing alert (same station+stage+state) isn't re-logged;
// a genuinely new row only appears when the stage or severity actually changes.
function dedupeKey(stationId: string, stage: string, state: string): string {
  return `${stationId}|${stage}|${state}`
}

function readExistingKeys(csvPath: string): Set<string> {
  const keys = new Set<string>()
  const lines = readFileSync(csvPath, 'utf-8').split('\n').filter(Boolean)
  for (const line of lines.slice(1)) {
    const cols = line.split(',')
    keys.add(dedupeKey(cols[1], cols[7], cols[9]))
  }
  return keys
}

export function appendAlerts(records: AlertLogRecord[], csvPath: string = CSV_PATH): { added: number } {
  mkdirSync(dirname(csvPath), { recursive: true })

  const fileExists = existsSync(csvPath)
  const existingKeys = fileExists ? readExistingKeys(csvPath) : new Set<string>()
  const newRows = records.filter((r) => !existingKeys.has(dedupeKey(r.stationId, r.stage, r.state)))

  if (!fileExists) {
    // ponytail: leading BOM so Excel/Windows tools detect UTF-8 instead of defaulting
    // to cp1252 and mangling tildes/ñ (e.g. "Mediterráneo" -> "MediterrÃ¡neo").
    appendFileSync(csvPath, UTF8_BOM + COLUMNS.join(',') + '\n', 'utf-8')
  }
  if (newRows.length > 0) {
    appendFileSync(csvPath, newRows.map(toRow).join('\n') + '\n', 'utf-8')
  }

  return { added: newRows.length }
}
