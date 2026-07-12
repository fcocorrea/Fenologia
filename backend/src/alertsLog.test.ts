import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { appendAlerts, type AlertLogRecord } from './alertsLog'

function record(overrides: Partial<AlertLogRecord> = {}): AlertLogRecord {
  return {
    timestamp: '2026-07-12T13:00:00.000Z',
    stationId: 'ST-009',
    country: 'Chile',
    hemisphere: 'Sur',
    climate: 'Mediterráneo',
    crop: 'Frutilla',
    category: 'Berry / fruta menor',
    stage: 'FLO',
    stageDescription: 'Floración',
    state: 'CRITICAL_HIGH',
    severity: 'CRITICAL',
    temperatureCelsius: 37.5,
    optMin: 15,
    optMax: 28,
    ...overrides,
  }
}

test('writes a header and one row for a new alert', () => {
  // #given
  const dir = mkdtempSync(join(tmpdir(), 'alerts-log-'))
  const csvPath = join(dir, 'alerts_log.csv')

  // #when
  const result = appendAlerts([record()], csvPath)

  // #then
  assert.equal(result.added, 1)
  const lines = readFileSync(csvPath, 'utf-8').trim().split('\n')
  assert.equal(lines.length, 2)
  assert.match(lines[0], /^timestamp,estacion_id/)
  rmSync(dir, { recursive: true, force: true })
})

test('skips a duplicate station+stage+state on a later refresh', () => {
  // #given
  const dir = mkdtempSync(join(tmpdir(), 'alerts-log-'))
  const csvPath = join(dir, 'alerts_log.csv')
  appendAlerts([record({ timestamp: '2026-07-12T13:00:00.000Z', temperatureCelsius: 37.5 })], csvPath)

  // #when
  const result = appendAlerts([record({ timestamp: '2026-07-12T13:15:00.000Z', temperatureCelsius: 37.9 })], csvPath)

  // #then
  assert.equal(result.added, 0)
  const lines = readFileSync(csvPath, 'utf-8').trim().split('\n')
  assert.equal(lines.length, 2)
  rmSync(dir, { recursive: true, force: true })
})

test('logs a new row when the alert state changes for the same station+stage', () => {
  // #given
  const dir = mkdtempSync(join(tmpdir(), 'alerts-log-'))
  const csvPath = join(dir, 'alerts_log.csv')
  appendAlerts([record({ state: 'WARNING_HIGH', severity: 'WARNING' })], csvPath)

  // #when
  const result = appendAlerts([record({ state: 'CRITICAL_HIGH', severity: 'CRITICAL' })], csvPath)

  // #then
  assert.equal(result.added, 1)
  const lines = readFileSync(csvPath, 'utf-8').trim().split('\n')
  assert.equal(lines.length, 3)
  rmSync(dir, { recursive: true, force: true })
})
