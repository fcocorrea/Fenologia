export type PhenologyModel = 'TROPICAL_FRUIT' | 'VEGETABLE' | 'BERRY' | 'DECIDUOUS'

export type StageCode =
  | 'SIEM'
  | 'VEG'
  | 'FLO'
  | 'DES'
  | 'PIN'
  | 'COS'
  | 'INV'
  | 'BULBO'
  | 'BOTON'
  | 'BROT'
  | 'PROD'

export const PHENOLOGY_MODELS: PhenologyModel[] = ['TROPICAL_FRUIT', 'VEGETABLE', 'BERRY', 'DECIDUOUS']

export const STAGE_CODES: StageCode[] = [
  'SIEM',
  'VEG',
  'FLO',
  'DES',
  'PIN',
  'COS',
  'INV',
  'BULBO',
  'BOTON',
  'BROT',
  'PROD',
]

export interface ThermalThreshold {
  tCritMin: number
  tOptMin: number
  tOptMax: number
  tCritMax: number
}

export interface ThermalThresholdRecord extends ThermalThreshold {
  phenologyModel: PhenologyModel
  stage: StageCode
  countryId: number | null
}

export interface ThermalThresholdLookup extends ThermalThreshold {
  isOverride: boolean
}

export type AlertState = 'CRITICAL_LOW' | 'WARNING_LOW' | 'OPTIMAL' | 'WARNING_HIGH' | 'CRITICAL_HIGH' | 'NO_DATA'

export type Hemisphere = 'Norte' | 'Sur'

export interface Crop {
  id: number
  name: string
  category: string
  phenologyModel: PhenologyModel
  priority: 'Alta' | 'Media' | 'Baja'
}

export interface Country {
  id: number
  name: string
  hemisphere: Hemisphere
  dominantClimate: string
}

export interface Station {
  id: string
  lat: number
  lon: number
  crop: Crop
  country: Country
  activeStages: StageCode[]
  dominantStage: StageCode | null
}

export const STAGE_DESCRIPTIONS: Record<StageCode, string> = {
  FLO: 'Floración',
  DES: 'Desarrollo de fruto',
  BROT: 'Brotación',
  PIN: 'Pinta / maduración',
  BULBO: 'Bulbificación',
  BOTON: 'Botón floral',
  VEG: 'Vegetativo',
  SIEM: 'Siembra',
  COS: 'Cosecha',
  PROD: 'Producción controlada',
  INV: 'Dormancia / Invernancia',
}

export const ALERT_STATE_META: Record<AlertState, { label: string; color: string }> = {
  CRITICAL_LOW: { label: 'Helada crítica', color: '#1e3a5f' },
  WARNING_LOW: { label: 'Frío anómalo', color: '#60a5fa' },
  OPTIMAL: { label: 'Óptimo', color: '#16a34a' },
  WARNING_HIGH: { label: 'Calor anómalo', color: '#f97316' },
  CRITICAL_HIGH: { label: 'Calor crítico', color: '#991b1b' },
  NO_DATA: { label: 'Sin datos', color: '#9ca3af' },
}
