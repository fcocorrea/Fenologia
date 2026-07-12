import { useCallback, useEffect, useRef, useState } from 'react'
import type { AlertState, MeasurementPoint, ThermalThreshold } from '../types'
import { INITIAL_STATIONS } from '../data/mockData'
import { logAlerts } from '../services/alertsLog'
import { fetchAllTemperatures } from '../services/openMeteo'
import { fetchThresholdsForStations } from '../services/thermalThresholds'

const REFRESH_INTERVAL_MS = 15 * 60 * 1000

// ponytail: mock seed carries placeholder temperatures/states for structural bootstrap
// (crop/country/coords) only — they've never been read from a real station, so no
// station may render as an alert until Open-Meteo confirms a live reading.
const PENDING_STATIONS: MeasurementPoint[] = INITIAL_STATIONS.map((s) => ({
  ...s,
  currentState: 'NO_DATA',
}))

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
  const [stations, setStations] = useState<MeasurementPoint[]>(PENDING_STATIONS)
  const [status, setStatus] = useState<WeatherStatus>('loading')
  const [lastFetchedAt, setLastFetchedAt] = useState<Date | null>(null)
  const stationsRef = useRef<MeasurementPoint[]>(PENDING_STATIONS)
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
      logAlerts(updated).catch(() => {})
    } catch {
      setStatus('error')
    } finally {
      isFetchingRef.current = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadThresholdsThenPoll = async () => {
      const thresholds = await fetchThresholdsForStations(stationsRef.current)
      if (cancelled) return

      const withLiveThresholds = stationsRef.current.map((station) => {
        const threshold = thresholds.get(station.id)
        return threshold === undefined ? station : { ...station, threshold }
      })
      stationsRef.current = withLiveThresholds
      setStations(withLiveThresholds)

      await fetchAndUpdate()
    }

    loadThresholdsThenPoll()
    const interval = setInterval(fetchAndUpdate, REFRESH_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [fetchAndUpdate])

  return { stations, status, lastFetchedAt, refresh: fetchAndUpdate }
}
