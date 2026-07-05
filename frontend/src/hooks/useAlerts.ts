import { useState, useCallback } from 'react'
import type { Alert, AlertFilters, AlertLifecycleState } from '../types'
import { INITIAL_ALERTS } from '../data/mockData'

export function useAlerts() {
  const [alerts, setAlerts] = useState<Alert[]>(INITIAL_ALERTS)
  const [filters, setFilters] = useState<AlertFilters>({
    lifecycle: 'ALL',
    severity: 'ALL',
    country: '',
  })

  const acknowledge = useCallback((alertId: string, user = 'operator@agrofeno.com') => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              lifecycle: 'ACKNOWLEDGED' as AlertLifecycleState,
              acknowledgedAt: new Date().toISOString(),
              acknowledgedBy: user,
            }
          : a,
      ),
    )
  }, [])

  const resolve = useCallback((alertId: string, user = 'operator@agrofeno.com') => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              lifecycle: 'RESOLVED' as AlertLifecycleState,
              resolvedAt: new Date().toISOString(),
              resolvedBy: user,
            }
          : a,
      ),
    )
  }, [])

  const filtered = alerts.filter((a) => {
    if (filters.lifecycle !== 'ALL' && a.lifecycle !== filters.lifecycle) return false
    if (filters.severity !== 'ALL' && a.severity !== filters.severity) return false
    if (filters.country && !a.countryName.toLowerCase().includes(filters.country.toLowerCase()))
      return false
    return true
  })

  const openCount = alerts.filter((a) => a.lifecycle === 'OPEN').length
  const criticalCount = alerts.filter(
    (a) => a.lifecycle === 'OPEN' && a.severity === 'CRITICAL',
  ).length

  return { alerts: filtered, allAlerts: alerts, filters, setFilters, acknowledge, resolve, openCount, criticalCount }
}
