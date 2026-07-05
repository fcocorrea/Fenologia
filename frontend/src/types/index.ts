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

export type AlertState =
  | 'CRITICAL_LOW'
  | 'WARNING_LOW'
  | 'OPTIMAL'
  | 'WARNING_HIGH'
  | 'CRITICAL_HIGH'
  | 'NO_DATA'

export type AlertLifecycleState = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED' | 'EXPIRED'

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

export interface GrowthStage {
  code: StageCode
  description: string
  criticalityRank: number
}

export interface ThermalThreshold {
  tCritMin: number
  tOptMin: number
  tOptMax: number
  tCritMax: number
}

export interface TemperatureReading {
  timestamp: string
  valueCelsius: number
  sourceId: string
}

export interface MeasurementPoint {
  id: string
  lat: number
  lon: number
  crop: Crop
  country: Country
  currentState: AlertState
  lastReading: TemperatureReading
  activeStages: StageCode[]
  dominantStage: StageCode | null
  threshold: ThermalThreshold | null
  isActive: boolean
}

export interface GridCell {
  id: string
  lat: number
  lon: number
  interpolatedValue: number
  state: AlertState
  contributingPointIds: string[]
}

export interface Alert {
  id: string
  pointId: string
  cropName: string
  countryName: string
  climateState: AlertState
  lifecycle: AlertLifecycleState
  dominantStage: StageCode
  triggeredTemperature: number
  threshold: ThermalThreshold
  openedAt: string
  acknowledgedAt?: string
  acknowledgedBy?: string
  resolvedAt?: string
  resolvedBy?: string
  severity: 'CRITICAL' | 'WARNING'
}

export interface HeatmapSnapshot {
  stations: MeasurementPoint[]
  gridCells: GridCell[]
  generatedAt: string
}

export interface MapLayerConfig {
  showStations: boolean
  showGrid: boolean
  showInactive: boolean
}

export interface AlertFilters {
  lifecycle: AlertLifecycleState | 'ALL'
  severity: 'CRITICAL' | 'WARNING' | 'ALL'
  country: string
}

export const ALERT_STATE_META: Record<
  AlertState,
  { label: string; color: string; bg: string; border: string; mapColor: string }
> = {
  CRITICAL_LOW: {
    label: 'Helada crítica',
    color: 'text-white',
    bg: 'bg-blue-900',
    border: 'border-blue-900',
    mapColor: '#1e3a5f',
  },
  WARNING_LOW: {
    label: 'Frío anómalo',
    color: 'text-white',
    bg: 'bg-blue-400',
    border: 'border-blue-400',
    mapColor: '#60a5fa',
  },
  OPTIMAL: {
    label: 'Óptimo',
    color: 'text-white',
    bg: 'bg-green-600',
    border: 'border-green-600',
    mapColor: '#16a34a',
  },
  WARNING_HIGH: {
    label: 'Calor anómalo',
    color: 'text-white',
    bg: 'bg-orange-500',
    border: 'border-orange-500',
    mapColor: '#f97316',
  },
  CRITICAL_HIGH: {
    label: 'Calor crítico',
    color: 'text-white',
    bg: 'bg-red-800',
    border: 'border-red-800',
    mapColor: '#991b1b',
  },
  NO_DATA: {
    label: 'Sin datos',
    color: 'text-gray-600',
    bg: 'bg-gray-200',
    border: 'border-gray-300',
    mapColor: '#9ca3af',
  },
}

export const LIFECYCLE_META: Record<
  AlertLifecycleState,
  { label: string; color: string; bg: string }
> = {
  OPEN: { label: 'Abierta', color: 'text-red-700', bg: 'bg-red-50' },
  ACKNOWLEDGED: { label: 'En revisión', color: 'text-amber-700', bg: 'bg-amber-50' },
  RESOLVED: { label: 'Resuelta', color: 'text-green-700', bg: 'bg-green-50' },
  EXPIRED: { label: 'Expirada', color: 'text-gray-600', bg: 'bg-gray-100' },
}

export const STAGE_META: Record<StageCode, GrowthStage> = {
  FLO: { code: 'FLO', description: 'Floración', criticalityRank: 10 },
  DES: { code: 'DES', description: 'Desarrollo de fruto', criticalityRank: 9 },
  BROT: { code: 'BROT', description: 'Brotación', criticalityRank: 8 },
  PIN: { code: 'PIN', description: 'Pinta / maduración', criticalityRank: 7 },
  BULBO: { code: 'BULBO', description: 'Bulbificación', criticalityRank: 7 },
  BOTON: { code: 'BOTON', description: 'Botón floral', criticalityRank: 7 },
  VEG: { code: 'VEG', description: 'Vegetativo', criticalityRank: 5 },
  SIEM: { code: 'SIEM', description: 'Siembra', criticalityRank: 5 },
  COS: { code: 'COS', description: 'Cosecha', criticalityRank: 4 },
  PROD: { code: 'PROD', description: 'Producción controlada', criticalityRank: 3 },
  INV: { code: 'INV', description: 'Dormancia / Invernancia', criticalityRank: 1 },
}
