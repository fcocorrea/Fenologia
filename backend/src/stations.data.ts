import type { Country, Crop, Station } from './types'

// ponytail: duplicated from frontend/src/data/mockData.ts (same station/crop/country ids)
// so the report can run server-side without a shared package. Keep both lists in sync
// when stations are added/removed.
const crops: Record<string, Crop> = {
  arandano: { id: 1, name: 'Arándano', category: 'Berry / fruta menor', phenologyModel: 'BERRY', priority: 'Alta' },
  mango: { id: 2, name: 'Mango', category: 'Fruta tropical', phenologyModel: 'TROPICAL_FRUIT', priority: 'Alta' },
  tomate: { id: 3, name: 'Tomate', category: 'Verdura / hortaliza', phenologyModel: 'VEGETABLE', priority: 'Alta' },
  manzana: { id: 4, name: 'Manzana', category: 'Fruta', phenologyModel: 'DECIDUOUS', priority: 'Alta' },
  frutilla: { id: 5, name: 'Frutilla', category: 'Berry / fruta menor', phenologyModel: 'BERRY', priority: 'Alta' },
  banano: { id: 6, name: 'Banano', category: 'Fruta tropical', phenologyModel: 'TROPICAL_FRUIT', priority: 'Alta' },
  uva: { id: 7, name: 'Uva de mesa', category: 'Fruta', phenologyModel: 'DECIDUOUS', priority: 'Alta' },
  ajo: { id: 8, name: 'Ajo', category: 'Verdura / hortaliza', phenologyModel: 'VEGETABLE', priority: 'Media' },
}

const countries: Record<string, Country> = {
  chile: { id: 1, name: 'Chile', hemisphere: 'Sur', dominantClimate: 'Mediterráneo' },
  espana: { id: 2, name: 'España', hemisphere: 'Norte', dominantClimate: 'Mediterráneo' },
  mexico: { id: 3, name: 'México', hemisphere: 'Norte', dominantClimate: 'Tropical/Subtropical' },
  colombia: { id: 4, name: 'Colombia', hemisphere: 'Norte', dominantClimate: 'Tropical' },
  italia: { id: 5, name: 'Italia', hemisphere: 'Norte', dominantClimate: 'Mediterráneo' },
  australia: { id: 6, name: 'Australia', hemisphere: 'Sur', dominantClimate: 'Mediterráneo/Semiárido' },
  argentina: { id: 7, name: 'Argentina', hemisphere: 'Sur', dominantClimate: 'Mediterráneo/Continental' },
  francia: { id: 8, name: 'Francia', hemisphere: 'Norte', dominantClimate: 'Oceánico/Continental' },
  peru: { id: 9, name: 'Perú', hemisphere: 'Sur', dominantClimate: 'Tropical/Semiárido' },
  grecia: { id: 10, name: 'Grecia', hemisphere: 'Norte', dominantClimate: 'Mediterráneo' },
  china: { id: 11, name: 'China', hemisphere: 'Norte', dominantClimate: 'Continental' },
  india: { id: 12, name: 'India', hemisphere: 'Norte', dominantClimate: 'Tropical Monzónico' },
}

export const STATIONS: Station[] = [
  { id: 'ST-001', lat: -33.45, lon: -70.65, crop: crops.arandano, country: countries.chile, activeStages: ['COS'], dominantStage: 'COS' },
  { id: 'ST-002', lat: 40.42, lon: -3.70, crop: crops.uva, country: countries.espana, activeStages: ['BROT'], dominantStage: 'BROT' },
  { id: 'ST-003', lat: 19.43, lon: -99.13, crop: crops.mango, country: countries.mexico, activeStages: ['FLO', 'DES'], dominantStage: 'FLO' },
  { id: 'ST-004', lat: 4.71, lon: -74.07, crop: crops.banano, country: countries.colombia, activeStages: ['VEG', 'DES'], dominantStage: 'DES' },
  { id: 'ST-005', lat: 41.90, lon: 12.50, crop: crops.tomate, country: countries.italia, activeStages: ['FLO'], dominantStage: 'FLO' },
  { id: 'ST-006', lat: -33.87, lon: 151.21, crop: crops.arandano, country: countries.australia, activeStages: ['FLO', 'DES'], dominantStage: 'FLO' },
  { id: 'ST-007', lat: -38.42, lon: -63.62, crop: crops.uva, country: countries.argentina, activeStages: ['DES', 'VEG'], dominantStage: 'DES' },
  { id: 'ST-008', lat: 46.23, lon: 2.21, crop: crops.manzana, country: countries.francia, activeStages: [], dominantStage: null },
  { id: 'ST-009', lat: -36.85, lon: -73.05, crop: crops.frutilla, country: countries.chile, activeStages: ['FLO', 'DES'], dominantStage: 'FLO' },
  { id: 'ST-010', lat: 37.98, lon: 23.73, crop: crops.tomate, country: countries.grecia, activeStages: ['VEG', 'FLO'], dominantStage: 'FLO' },
  { id: 'ST-011', lat: -12.05, lon: -77.05, crop: crops.mango, country: countries.peru, activeStages: ['DES', 'COS'], dominantStage: 'DES' },
  { id: 'ST-012', lat: 30.57, lon: 104.07, crop: crops.ajo, country: countries.china, activeStages: ['BULBO'], dominantStage: 'BULBO' },
  { id: 'ST-013', lat: 20.59, lon: 78.96, crop: crops.mango, country: countries.india, activeStages: ['FLO'], dominantStage: 'FLO' },
]
