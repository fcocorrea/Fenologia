import type { ThermalThresholdRecord } from './types'

// ponytail: temperatures below are placeholder values consistent with frontend/src/data/mockData.ts,
// not agronomist-validated ranges. Replace per (phenologyModel, stage) as real data arrives.
export const THERMAL_THRESHOLD_SEED: ThermalThresholdRecord[] = [
  // BERRY — global defaults
  { phenologyModel: 'BERRY', stage: 'VEG', countryId: null, tCritMin: 2, tOptMin: 10, tOptMax: 24, tCritMax: 32 },
  { phenologyModel: 'BERRY', stage: 'FLO', countryId: null, tCritMin: 2, tOptMin: 15, tOptMax: 28, tCritMax: 35 },
  { phenologyModel: 'BERRY', stage: 'DES', countryId: null, tCritMin: 2, tOptMin: 12, tOptMax: 25, tCritMax: 32 },
  { phenologyModel: 'BERRY', stage: 'COS', countryId: null, tCritMin: 2, tOptMin: 10, tOptMax: 22, tCritMax: 30 },
  { phenologyModel: 'BERRY', stage: 'INV', countryId: null, tCritMin: -5, tOptMin: 0, tOptMax: 15, tCritMax: 25 },

  // DECIDUOUS — global defaults
  { phenologyModel: 'DECIDUOUS', stage: 'BROT', countryId: null, tCritMin: 0, tOptMin: 10, tOptMax: 25, tCritMax: 35 },
  { phenologyModel: 'DECIDUOUS', stage: 'FLO', countryId: null, tCritMin: 0, tOptMin: 12, tOptMax: 26, tCritMax: 34 },
  { phenologyModel: 'DECIDUOUS', stage: 'DES', countryId: null, tCritMin: 0, tOptMin: 10, tOptMax: 30, tCritMax: 35 },
  { phenologyModel: 'DECIDUOUS', stage: 'PIN', countryId: null, tCritMin: 0, tOptMin: 12, tOptMax: 28, tCritMax: 36 },
  { phenologyModel: 'DECIDUOUS', stage: 'COS', countryId: null, tCritMin: 0, tOptMin: 10, tOptMax: 26, tCritMax: 34 },
  { phenologyModel: 'DECIDUOUS', stage: 'INV', countryId: null, tCritMin: -10, tOptMin: -2, tOptMax: 10, tCritMax: 20 },

  // TROPICAL_FRUIT — global defaults
  { phenologyModel: 'TROPICAL_FRUIT', stage: 'VEG', countryId: null, tCritMin: 14, tOptMin: 20, tOptMax: 30, tCritMax: 38 },
  { phenologyModel: 'TROPICAL_FRUIT', stage: 'FLO', countryId: null, tCritMin: 12, tOptMin: 20, tOptMax: 30, tCritMax: 38 },
  { phenologyModel: 'TROPICAL_FRUIT', stage: 'DES', countryId: null, tCritMin: 14, tOptMin: 22, tOptMax: 32, tCritMax: 40 },
  { phenologyModel: 'TROPICAL_FRUIT', stage: 'COS', countryId: null, tCritMin: 14, tOptMin: 20, tOptMax: 30, tCritMax: 38 },

  // VEGETABLE — global defaults
  { phenologyModel: 'VEGETABLE', stage: 'SIEM', countryId: null, tCritMin: 5, tOptMin: 15, tOptMax: 25, tCritMax: 32 },
  { phenologyModel: 'VEGETABLE', stage: 'VEG', countryId: null, tCritMin: 5, tOptMin: 16, tOptMax: 26, tCritMax: 34 },
  { phenologyModel: 'VEGETABLE', stage: 'FLO', countryId: null, tCritMin: 5, tOptMin: 18, tOptMax: 28, tCritMax: 36 },
  { phenologyModel: 'VEGETABLE', stage: 'BULBO', countryId: null, tCritMin: -2, tOptMin: 10, tOptMax: 24, tCritMax: 32 },
  { phenologyModel: 'VEGETABLE', stage: 'COS', countryId: null, tCritMin: 5, tOptMin: 15, tOptMax: 26, tCritMax: 34 },

  // Per-country overrides (demo of the override-first hierarchy — countryId matches frontend/src/data/mockData.ts)
  { phenologyModel: 'VEGETABLE', stage: 'BULBO', countryId: 11, tCritMin: -4, tOptMin: 8, tOptMax: 22, tCritMax: 30 }, // China
  { phenologyModel: 'BERRY', stage: 'FLO', countryId: 6, tCritMin: 3, tOptMin: 14, tOptMax: 27, tCritMax: 34 }, // Australia
]
