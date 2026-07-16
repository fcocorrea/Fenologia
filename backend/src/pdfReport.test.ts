import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateReportPdf } from './pdfReport'
import type { ReportEntry } from './reportService'
import type { Station } from './types'

function station(overrides: Partial<Station> = {}): Station {
  return {
    id: 'ST-001',
    lat: -33.45,
    lon: -70.65,
    crop: { id: 1, name: 'Arándano', category: 'Berry / fruta menor', phenologyModel: 'BERRY', priority: 'Alta' },
    country: { id: 1, name: 'Chile', hemisphere: 'Sur', dominantClimate: 'Mediterráneo' },
    activeStages: ['COS'],
    dominantStage: 'COS',
    ...overrides,
  }
}

test('generates a well-formed PDF covering an in-range station and an out-of-season station', async () => {
  // #given
  const entries: ReportEntry[] = [
    {
      station: station(),
      temperatureCelsius: 14.2,
      fetchedAt: '2026-07-15T09:00:00Z',
      state: 'OPTIMAL',
      threshold: { tCritMin: 2, tOptMin: 10, tOptMax: 22, tCritMax: 30, isOverride: false },
    },
    {
      station: station({ id: 'ST-008', activeStages: [], dominantStage: null }),
      temperatureCelsius: 8.0,
      fetchedAt: '2026-07-15T09:00:00Z',
      state: 'NO_DATA',
      threshold: null,
    },
  ]

  // #when
  const pdf = await generateReportPdf(new Date('2026-07-15T09:00:00Z'), entries)

  // #then
  assert.equal(pdf.subarray(0, 4).toString('ascii'), '%PDF')
  assert.ok(pdf.length > 1000, `expected a substantial PDF, got ${pdf.length} bytes`)
})
