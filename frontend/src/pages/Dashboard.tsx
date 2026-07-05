import { useState, useCallback } from 'react'
import type { MapLayerConfig, MeasurementPoint } from '../types'
import { useWeatherReadings } from '../hooks/useWeatherReadings'
import { useAlerts } from '../hooks/useAlerts'
import { HeatmapMap } from '../components/map/HeatmapMap'
import { AlertPanel } from '../components/alerts/AlertPanel'
import { StationDetailDrawer } from '../components/stations/StationDetailDrawer'
import { Header } from '../components/layout/Header'
import { DemoBanner } from '../components/layout/DemoBanner'

export function Dashboard() {
  const { stations, status: weatherStatus, lastFetchedAt, refresh } = useWeatherReadings()
  const { alerts, filters, setFilters, acknowledge, resolve, openCount, criticalCount } = useAlerts()

  const [currentMonth, setCurrentMonth] = useState<number>(new Date().getMonth() + 1)
  const [selectedStation, setSelectedStation] = useState<MeasurementPoint | null>(null)
  const [locatedPointId, setLocatedPointId] = useState<string | null>(null)
  const [layerConfig, setLayerConfig] = useState<MapLayerConfig>({
    showStations: true,
    showGrid: true,
    showInactive: false,
  })

  const handleLayerChange = useCallback((key: keyof MapLayerConfig, value: boolean) => {
    setLayerConfig((prev) => ({ ...prev, [key]: value }))
  }, [])

  const handleLocate = useCallback(
    (pointId: string) => {
      const station = stations.find((s) => s.id === pointId) ?? null
      setSelectedStation(station)
      setLocatedPointId(pointId)
    },
    [stations],
  )

  const handleStationClick = useCallback((station: MeasurementPoint) => {
    setSelectedStation(station)
    setLocatedPointId(station.id)
  }, [])

  const handleCloseDrawer = useCallback(() => {
    setSelectedStation(null)
    setLocatedPointId(null)
  }, [])

  const activeCount = stations.filter((s) => s.isActive).length

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <DemoBanner />
      <Header
        activeStations={activeCount}
        openAlerts={openCount}
        criticalAlerts={criticalCount}
        currentMonth={currentMonth}
        onMonthChange={setCurrentMonth}
        weatherStatus={weatherStatus}
        lastFetchedAt={lastFetchedAt}
        onRefresh={refresh}
      />

      <main className="flex flex-1 overflow-hidden">
        <section
          className="relative flex-1 overflow-hidden"
          aria-label="Mapa global de cultivos"
        >
          <HeatmapMap
            stations={stations}
            layerConfig={layerConfig}
            onLayerChange={handleLayerChange}
            onStationClick={handleStationClick}
            selectedStationId={locatedPointId}
          />
        </section>

        <section
          className="w-80 shrink-0 overflow-hidden"
          aria-label="Panel de alertas climáticas"
        >
          <AlertPanel
            alerts={alerts}
            filters={filters}
            onFilterChange={setFilters}
            onAcknowledge={acknowledge}
            onResolve={resolve}
            onLocate={handleLocate}
            openCount={openCount}
            criticalCount={criticalCount}
          />
        </section>
      </main>

      <StationDetailDrawer
        station={selectedStation}
        currentMonth={currentMonth}
        onClose={handleCloseDrawer}
      />
    </div>
  )
}
