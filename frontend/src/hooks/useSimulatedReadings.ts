import { useEffect, useRef, useState } from 'react'
import type { AlertState, MeasurementPoint, ThermalThreshold } from '../types'
import { CLIMATE_ENVELOPES, INITIAL_STATIONS } from '../data/mockData'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function nextTemperature(current: number, floor: number, ceiling: number): number {
  const drift = (Math.random() - 0.5) * 2.0
  return clamp(current + drift, floor, ceiling)
}

function classifyTemperature(temp: number, threshold: ThermalThreshold | null): AlertState {
  if (!threshold) return 'NO_DATA'
  if (temp < threshold.tCritMin) return 'CRITICAL_LOW'
  if (temp < threshold.tOptMin) return 'WARNING_LOW'
  if (temp > threshold.tCritMax) return 'CRITICAL_HIGH'
  if (temp > threshold.tOptMax) return 'WARNING_HIGH'
  return 'OPTIMAL'
}

export function useSimulatedReadings(tickMs = 10_000) {
  const [stations, setStations] = useState<MeasurementPoint[]>(INITIAL_STATIONS)
  const pendingRef = useRef<Map<string, number>>(new Map())

  useEffect(() => {
    const interval = setInterval(() => {
      setStations((prev) =>
        prev.map((station) => {
          if (!station.isActive || !station.threshold) return station

          const envelope =
            CLIMATE_ENVELOPES[station.country.dominantClimate] ?? { floor: 0, ceiling: 35 }

          const newTemp = nextTemperature(
            station.lastReading.valueCelsius,
            envelope.floor,
            envelope.ceiling,
          )

          const rawState = classifyTemperature(newTemp, station.threshold)

          // Debounce: warning transitions require 2 consecutive confirming readings
          const pendingKey = station.id
          const pendingCount = pendingRef.current.get(pendingKey) ?? 0

          let finalState: AlertState
          const isCritical = rawState === 'CRITICAL_LOW' || rawState === 'CRITICAL_HIGH'
          const isWarning = rawState === 'WARNING_LOW' || rawState === 'WARNING_HIGH'

          if (isCritical) {
            // Critical bypasses debounce
            pendingRef.current.delete(pendingKey)
            finalState = rawState
          } else if (isWarning && rawState !== station.currentState) {
            if (pendingCount >= 1) {
              pendingRef.current.delete(pendingKey)
              finalState = rawState
            } else {
              pendingRef.current.set(pendingKey, pendingCount + 1)
              finalState = station.currentState
            }
          } else {
            pendingRef.current.delete(pendingKey)
            finalState = rawState
          }

          return {
            ...station,
            currentState: finalState,
            lastReading: {
              timestamp: new Date().toISOString(),
              valueCelsius: Math.round(newTemp * 10) / 10,
              sourceId: 'MOCK',
            },
          }
        }),
      )
    }, tickMs)

    return () => clearInterval(interval)
  }, [tickMs])

  return stations
}
