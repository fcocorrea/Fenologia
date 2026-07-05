import type { MeasurementPoint } from '../../types'
import { ALERT_STATE_META, STAGE_META } from '../../types'
import { AlertStateBadge } from '../ui/AlertStateBadge'
import { PhenologyCalendar } from './PhenologyCalendar'

interface Props {
  station: MeasurementPoint | null
  currentMonth: number
  onClose: () => void
}

function ThermalGauge({ temp, threshold }: { temp: number; threshold: NonNullable<MeasurementPoint['threshold']> }) {
  const { tCritMin, tOptMin, tOptMax, tCritMax } = threshold
  const range = tCritMax - tCritMin || 1
  const pct = Math.min(100, Math.max(0, ((temp - tCritMin) / range) * 100))

  return (
    <div aria-label="Indicador térmico">
      <div className="relative h-3 w-full rounded-full overflow-hidden">
        <div className="absolute inset-0 flex">
          <div style={{ width: `${((tOptMin - tCritMin) / range) * 100}%` }} className="bg-blue-400" />
          <div style={{ width: `${((tOptMax - tOptMin) / range) * 100}%` }} className="bg-green-500" />
          <div style={{ width: `${((tCritMax - tOptMax) / range) * 100}%` }} className="bg-red-500" />
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 h-4 w-1 rounded-full bg-gray-900 shadow"
          style={{ left: `calc(${pct}% - 2px)` }}
          role="presentation"
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-gray-400 font-mono">
        <span>{tCritMin}°C</span>
        <span>{tOptMin}°C</span>
        <span className="font-semibold text-gray-700">{temp}°C</span>
        <span>{tOptMax}°C</span>
        <span>{tCritMax}°C</span>
      </div>
    </div>
  )
}

export function StationDetailDrawer({ station, currentMonth, onClose }: Props) {
  if (!station) return null

  const meta = ALERT_STATE_META[station.currentState]
  const lastSeen = new Date(station.lastReading.timestamp).toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  return (
    <aside
      className="fixed inset-y-0 right-0 z-[500] flex w-80 flex-col border-l border-gray-200 bg-white shadow-2xl"
      aria-label={`Detalle de estación: ${station.crop.name} en ${station.country.name}`}
    >
      {/* Header */}
      <div
        className="flex items-start justify-between p-5"
        style={{ borderBottom: `3px solid ${meta.mapColor}` }}
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-gray-400">{station.id}</span>
            <AlertStateBadge state={station.currentState} size="sm" />
          </div>
          <h2 className="mt-1 text-lg font-bold text-gray-900">{station.crop.name}</h2>
          <p className="text-sm text-gray-500">
            {station.country.name} · {station.country.hemisphere === 'Sur' ? 'Hemisferio Sur' : 'Hemisferio Norte'}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">
            {station.country.dominantClimate} · {station.crop.phenologyModel.replace('_', ' ').toLowerCase()}
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          aria-label="Cerrar panel de detalle"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-6">
        {/* Temperature reading */}
        <section aria-labelledby="temp-heading">
          <h3 id="temp-heading" className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Lectura actual
          </h3>
          <div className="flex items-end gap-2">
            <span
              className="text-4xl font-bold tabular-nums"
              style={{ color: meta.mapColor }}
            >
              {station.lastReading.valueCelsius}°C
            </span>
            <span className="mb-1 text-xs text-gray-400">última actualización {lastSeen}</span>
          </div>

          {station.threshold ? (
            <div className="mt-3">
              <ThermalGauge temp={station.lastReading.valueCelsius} threshold={station.threshold} />
            </div>
          ) : (
            <p className="mt-2 text-xs text-gray-400">Sin rango térmico definido (fuera de temporada)</p>
          )}
        </section>

        {/* Active stages */}
        <section aria-labelledby="stages-heading">
          <h3 id="stages-heading" className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Etapas fenológicas activas
          </h3>
          {station.activeStages.length > 0 ? (
            <ul className="space-y-2">
              {station.activeStages.map((code) => {
                const stage = STAGE_META[code]
                const isDominant = code === station.dominantStage
                return (
                  <li key={code} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-gray-700">{code}</span>
                      <span className="ml-2 text-xs text-gray-500">{stage.description}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400">rank {stage.criticalityRank}</span>
                      {isDominant && (
                        <span className="rounded-full bg-gray-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                          dominante
                        </span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-gray-400">Fuera de temporada — sin etapas activas</p>
          )}
        </section>

        {/* Station coordinates */}
        <section aria-labelledby="coords-heading">
          <h3 id="coords-heading" className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Ubicación
          </h3>
          <p className="font-mono text-sm text-gray-600">
            {station.lat.toFixed(4)}°, {station.lon.toFixed(4)}°
          </p>
        </section>

        {/* Phenology calendar */}
        <PhenologyCalendar
          cropName={station.crop.name}
          countryName={station.country.name}
          currentMonth={currentMonth}
        />
      </div>
    </aside>
  )
}
