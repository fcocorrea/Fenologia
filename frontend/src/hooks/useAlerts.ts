import { useEffect, useState } from 'react'
import type { Alert, AlertFilters, MeasurementPoint } from '../types'
import { ALERT_STATES, severityOf } from '../types'

// ponytail: derives alerts straight from the latest station reading each refresh — no
// debounce, no persisted history. Upgrade to a stateful AlertEngine (ARCHITECTURE_PLANNING.md
// §1.4/§3.4) once alerts need to survive a reload or debounce flapping readings.
function deriveAlerts(stations: MeasurementPoint[], prev: Record<string, Alert>): Record<string, Alert> {
  const next = { ...prev }

  for (const station of stations) {
    const existing = next[station.id]
    const inAlertState = ALERT_STATES.includes(station.currentState)

    if (inAlertState && station.dominantStage && station.threshold) {
      const isUnresolved = existing && existing.lifecycle !== 'RESOLVED' && existing.lifecycle !== 'EXPIRED'
      next[station.id] = {
        id: `AL-${station.id}`,
        pointId: station.id,
        cropName: station.crop.name,
        countryName: station.country.name,
        climateState: station.currentState,
        lifecycle: isUnresolved ? existing.lifecycle : 'OPEN',
        dominantStage: station.dominantStage,
        triggeredTemperature: station.lastReading.valueCelsius,
        threshold: station.threshold,
        openedAt: isUnresolved ? existing.openedAt : new Date().toISOString(),
        severity: severityOf(station.currentState),
      }
    } else if (existing && existing.lifecycle === 'OPEN') {
      next[station.id] = {
        ...existing,
        lifecycle: 'RESOLVED',
        resolvedAt: new Date().toISOString(),
        resolvedBy: 'AUTO',
      }
    }
  }

  return next
}

export function useAlerts(stations: MeasurementPoint[]) {
  const [alertsByStation, setAlertsByStation] = useState<Record<string, Alert>>({})
  const [filters, setFilters] = useState<AlertFilters>({
    severity: 'ALL',
    country: '',
  })

  useEffect(() => {
    setAlertsByStation((prev) => deriveAlerts(stations, prev))
  }, [stations])

  const alerts = Object.values(alertsByStation).sort((a, b) => b.openedAt.localeCompare(a.openedAt))

  const filtered = alerts.filter((a) => {
    if (filters.severity !== 'ALL' && a.severity !== filters.severity) return false
    if (filters.country && !a.countryName.toLowerCase().includes(filters.country.toLowerCase()))
      return false
    return true
  })

  const openCount = alerts.filter((a) => a.lifecycle === 'OPEN').length
  const criticalCount = alerts.filter(
    (a) => a.lifecycle === 'OPEN' && a.severity === 'CRITICAL',
  ).length

  return { alerts: filtered, allAlerts: alerts, filters, setFilters, openCount, criticalCount }
}
