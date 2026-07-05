import { MapContainer, TileLayer, CircleMarker, useMap } from 'react-leaflet'
import { useEffect, useRef } from 'react'
import type { LatLngBoundsExpression } from 'leaflet'
import type { MapLayerConfig, MeasurementPoint } from '../../types'
import { ALERT_STATE_META } from '../../types'
import { StationMarker } from './StationMarker'
import { MapControls } from './MapControls'

interface Props {
  stations: MeasurementPoint[]
  layerConfig: MapLayerConfig
  onLayerChange: (key: keyof MapLayerConfig, value: boolean) => void
  onStationClick: (station: MeasurementPoint) => void
  selectedStationId: string | null
}

const WORLD_BOUNDS: LatLngBoundsExpression = [
  [-80, -180],
  [80, 180],
]

function FitSelectedStation({ stations, selectedId }: { stations: MeasurementPoint[]; selectedId: string | null }) {
  const map = useMap()
  const prevId = useRef<string | null>(null)

  useEffect(() => {
    if (!selectedId || selectedId === prevId.current) return
    const station = stations.find((s) => s.id === selectedId)
    if (station) {
      map.flyTo([station.lat, station.lon], 6, { duration: 0.8 })
      prevId.current = selectedId
    }
  }, [selectedId, stations, map])

  return null
}

function IdwGridLayer({ stations }: { stations: MeasurementPoint[] }) {
  const GRID_STEP = 4
  const RADIUS_KM = 15

  const cells: { lat: number; lon: number; color: string }[] = []

  for (let lat = -60; lat <= 70; lat += GRID_STEP) {
    for (let lon = -170; lon <= 170; lon += GRID_STEP) {
      let totalWeight = 0
      let weightedTemp = 0
      let closestThreshold = null as MeasurementPoint['threshold']

      for (const s of stations) {
        if (!s.isActive || !s.threshold) continue
        const dlat = lat - s.lat
        const dlon = lon - s.lon
        const distKm = Math.sqrt(dlat * dlat + dlon * dlon) * 111

        if (distKm > RADIUS_KM) continue

        const w = 1 / (distKm * distKm + 1)
        totalWeight += w
        weightedTemp += w * s.lastReading.valueCelsius
        if (!closestThreshold) closestThreshold = s.threshold
      }

      if (totalWeight === 0) continue

      const temp = weightedTemp / totalWeight
      let state = 'OPTIMAL' as MeasurementPoint['currentState']

      if (closestThreshold) {
        if (temp < closestThreshold.tCritMin) state = 'CRITICAL_LOW'
        else if (temp < closestThreshold.tOptMin) state = 'WARNING_LOW'
        else if (temp > closestThreshold.tCritMax) state = 'CRITICAL_HIGH'
        else if (temp > closestThreshold.tOptMax) state = 'WARNING_HIGH'
      }

      cells.push({ lat, lon, color: ALERT_STATE_META[state].mapColor })
    }
  }

  return (
    <>
      {cells.map((cell) => (
        <CircleMarker
          key={`${cell.lat}-${cell.lon}`}
          center={[cell.lat, cell.lon]}
          radius={20}
          pathOptions={{
            color: 'transparent',
            fillColor: cell.color,
            fillOpacity: 0.2,
            weight: 0,
          }}
          interactive={false}
        />
      ))}
    </>
  )
}

export function HeatmapMap({
  stations,
  layerConfig,
  onLayerChange,
  onStationClick,
  selectedStationId,
}: Props) {
  const visibleStations = layerConfig.showInactive
    ? stations
    : stations.filter((s) => s.isActive)

  return (
    <div className="relative w-full overflow-hidden rounded-none" style={{ height: '100%' }}>
      <MapContainer
        center={[20, 10]}
        zoom={2}
        maxBounds={WORLD_BOUNDS}
        maxBoundsViscosity={0.9}
        minZoom={2}
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
      >
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
          attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a>'
          maxZoom={19}
        />

        {layerConfig.showGrid && <IdwGridLayer stations={stations} />}

        {layerConfig.showStations &&
          visibleStations.map((station) => (
            <StationMarker
              key={station.id}
              station={station}
              onClick={onStationClick}
            />
          ))}

        <FitSelectedStation stations={stations} selectedId={selectedStationId} />
      </MapContainer>

      <MapControls config={layerConfig} onChange={onLayerChange} />
    </div>
  )
}
