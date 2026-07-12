import assert from 'node:assert/strict'
import { test } from 'node:test'
import { InMemoryThermalThresholdRepository } from './thermalThresholdRepository'
import { THERMAL_THRESHOLD_SEED } from './thermalThresholds.data'

test('falls back to the global default when no country override exists', () => {
  // #given
  const repo = new InMemoryThermalThresholdRepository(THERMAL_THRESHOLD_SEED)

  // #when
  const result = repo.get('BERRY', 'COS', 999)

  // #then
  assert.equal(result?.isOverride, false)
  assert.equal(result?.tOptMin, 10)
})

test('prefers the country override over the global default', () => {
  // #given
  const repo = new InMemoryThermalThresholdRepository(THERMAL_THRESHOLD_SEED)

  // #when
  const result = repo.get('VEGETABLE', 'BULBO', 11)

  // #then
  assert.equal(result?.isOverride, true)
  assert.equal(result?.tCritMin, -4)
})

test('returns null when no default exists for the model/stage combination', () => {
  // #given
  const repo = new InMemoryThermalThresholdRepository([])

  // #when
  const result = repo.get('BERRY', 'COS', null)

  // #then
  assert.equal(result, null)
})
