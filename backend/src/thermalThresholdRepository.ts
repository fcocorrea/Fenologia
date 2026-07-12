import type { PhenologyModel, StageCode, ThermalThresholdLookup, ThermalThresholdRecord } from './types'

export interface ThermalThresholdRepository {
  get(model: PhenologyModel, stage: StageCode, countryId: number | null): ThermalThresholdLookup | null
}

// ponytail: in-memory, not Postgres-backed as ARCHITECTURE_PLANNING.md §7.1 eventually calls for.
// Upgrade to a PostgresThermalThresholdRepository behind this same interface once thresholds need
// to be edited at runtime (today they only change via a code deploy).
export class InMemoryThermalThresholdRepository implements ThermalThresholdRepository {
  constructor(private readonly records: ThermalThresholdRecord[]) {}

  get(model: PhenologyModel, stage: StageCode, countryId: number | null): ThermalThresholdLookup | null {
    const override =
      countryId != null
        ? this.records.find(
            (r) => r.phenologyModel === model && r.stage === stage && r.countryId === countryId,
          )
        : undefined

    const record =
      override ??
      this.records.find((r) => r.phenologyModel === model && r.stage === stage && r.countryId === null)

    if (!record) return null

    const { tCritMin, tOptMin, tOptMax, tCritMax } = record
    return { tCritMin, tOptMin, tOptMax, tCritMax, isOverride: record.countryId !== null }
  }
}
