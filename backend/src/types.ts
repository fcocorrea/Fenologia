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
