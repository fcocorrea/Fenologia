import { useCallback, useEffect, useRef, useState } from 'react'
import type { AlertState, MeasurementPoint, ThermalThreshold } from '../types'
import { INITIAL_STATIONS } from '../data/mockData'
import { fetchAllTemperatures } from '../services/openMeteo'

const REFRESH_INTERVAL_MS = 15 * 60 * 1000

function classifyTemperature(temp: number, threshold: ThermalThreshold | null): AlertState {
  if (!threshold) return 'NO_DATA'
  if (temp < threshold.tCritMin) return 'CRITICAL_LOW'
  if (temp < threshold.tOptMin) return 'WARNING_LOW'
  if (temp > threshold.tCritMax) return 'CRITICAL_HIGH'
  if (temp > threshold.tOptMax) return 'WARNING_HIGH'
  return 'OPTIMAL'
}

export type WeatherStatus = 'loading' | 'live' | 'error'

export function useWeatherReadings(): {
  stations: MeasurementPoint[]
  status: WeatherStatus
  lastFetchedAt: Date | null
  refresh: () => void
} {
  const [stations, setStations] = useState<MeasurementPoint[]>(INITIAL_STATIONS)
  const [status, setStatus] = useState<WeatherStatus>('loading')
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null)
  const stationsRef = useRef<MeasurementPoint[]>(INITIAL_STATIONS)
  const isFetchingRef = useRef(false)

  const fetchAndUpdate = useCallback(async () => {
    if (isFetchingRef.current) return
    isFetchingRef.current = true

    try {
      const current = stationsRef.current
      const results = await fetchAllTemperatures(
        current.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon })),
      )

      const updated = current.map((station) => {
        const result = results.get(station.id)
        if (!result || result instanceof Error) return station

        const newTemp = Math.round(result.temperatureCelsius * 10) / 10
        return {
          ...station,
          currentState: classifyTemperature(newTemp, station.threshold),
          lastReading: {
            timestamp: new Date(result.fetchedAt).toISOString(),
            valueCelsius: newTemp,
            sourceId: 'OPEN-METEO',
          },
        }
      })

      stationsRef.current = updated
      setStations(updated)
      setStatus('live')
      setLastFetchedAt(new Date())
    } catch {
      setStatus('error')
    } finally {
      isFetchingRef.current = false
    }
  }, [])

  useEffect(() => {
    fetchAndUpdate()
    const interval = setInterval(fetchAndUpdate, REFRESH_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [fetchAndUpdate])

  return { stations, status, lastFetchedAt, refresh: fetchAndUpdate }
}
