import type { MeasurementPoint, ThermalThreshold } from '../types'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export async function fetchThreshold(
  phenologyModel: string,
  stage: string,
  countryId: number,
): Promise<ThermalThreshold | null> {
  const url = `${BASE_URL}/api/thresholds?model=${phenologyModel}&stage=${stage}&countryId=${countryId}`
  const res = await fetch(url)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Thresholds API ${res.status}: ${res.statusText}`)
  const data = await res.json()
  return {
    tCritMin: data.tCritMin,
    tOptMin: data.tOptMin,
    tOptMax: data.tOptMax,
    tCritMax: data.tCritMax,
  }
}

/**
 * Maps station id -> threshold. A value of `undefined` means the fetch failed
 * (network/API error) and the caller should keep the station's existing threshold.
 */
export async function fetchThresholdsForStations(
  stations: MeasurementPoint[],
): Promise<Map<string, ThermalThreshold | null | undefined>> {
  const results = await Promise.allSettled(
    stations.map((s) =>
      s.dominantStage
        ? fetchThreshold(s.crop.phenologyModel, s.dominantStage, s.country.id)
        : Promise.resolve(null),
    ),
  )

  const map = new Map<string, ThermalThreshold | null | undefined>()
  stations.forEach((s, i) => {
    const result = results[i]
    map.set(s.id, result.status === 'fulfilled' ? result.value : undefined)
  })
  return map
}
