import { CircleMarker, Tooltip } from 'react-leaflet'
import type { MeasurementPoint } from '../../types'
import { ALERT_STATE_META, STAGE_META } from '../../types'

interface Props {
  station: MeasurementPoint
  onClick: (station: MeasurementPoint) => void
}

const PULSE_STATES = new Set(['CRITICAL_LOW', 'CRITICAL_HIGH'])

export function StationMarker({ station, onClick }: Props) {
  const meta = ALERT_STATE_META[station.currentState]
  const isCritical = PULSE_STATES.has(station.currentState)
  const isInactive = !station.isActive

  return (
    <>
      {/* Pulse ring for critical stations */}
      {isCritical && (
        <CircleMarker
          center={[station.lat, station.lon]}
          radius={18}
          pathOptions={{
            color: meta.mapColor,
            fillColor: meta.mapColor,
            fillOpacity: 0.15,
            weight: 1,
            opacity: 0.4,
          }}
          interactive={false}
        />
      )}

      <CircleMarker
        center={[station.lat, station.lon]}
        radius={isInactive ? 7 : 10}
        pathOptions={{
          color: isInactive ? '#9ca3af' : meta.mapColor,
          fillColor: isInactive ? '#d1d5db' : meta.mapColor,
          fillOpacity: isInactive ? 0.4 : 0.85,
          weight: isInactive ? 1 : 2,
        }}
        eventHandlers={{ click: () => onClick(station) }}
      >
        <Tooltip direction="top" offset={[0, -12]} opacity={1}>
          <div className="min-w-[160px] text-xs">
            <div className="font-semibold text-gray-900">
              {station.crop.name} · {station.country.name}
            </div>
            <div className="mt-1 text-gray-600">
              {station.lastReading.valueCelsius}°C ·{' '}
              <span style={{ color: meta.mapColor }}>{meta.label}</span>
            </div>
            {station.dominantStage && (
              <div className="text-gray-400">
                Etapa dominante: {STAGE_META[station.dominantStage].description}
              </div>
            )}
          </div>
        </Tooltip>
      </CircleMarker>
    </>
  )
}
