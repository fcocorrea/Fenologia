import type { Alert } from '../../types'
import { STAGE_META } from '../../types'
import { AlertStateBadge } from '../ui/AlertStateBadge'
import { LifecycleStateBadge } from '../ui/LifecycleStateBadge'

interface Props {
  alert: Alert
  onAcknowledge: (id: string) => void
  onResolve: (id: string) => void
  onLocate: (pointId: string) => void
}

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 60) return `hace ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs} h`
  return `hace ${Math.floor(hrs / 24)} d`
}

export function AlertCard({ alert, onAcknowledge, onResolve, onLocate }: Props) {
  const isClosed = alert.lifecycle === 'RESOLVED' || alert.lifecycle === 'EXPIRED'

  return (
    <article
      className={`border-b border-gray-100 p-4 transition-colors hover:bg-gray-50 ${
        isClosed ? 'opacity-60' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <AlertStateBadge state={alert.climateState} size="sm" />
            <LifecycleStateBadge state={alert.lifecycle} />
          </div>

          <h3 className="mt-1.5 text-sm font-semibold text-gray-900 truncate">
            {alert.cropName}
            <span className="font-normal text-gray-500"> · {alert.countryName}</span>
          </h3>

          <p className="mt-0.5 text-xs text-gray-500">
            Etapa dominante:{' '}
            <strong className="font-medium text-gray-700">
              {STAGE_META[alert.dominantStage].description}
            </strong>{' '}
            (rango {alert.dominantStage})
          </p>

          <div className="mt-1.5 flex items-center gap-3 text-xs text-gray-400">
            <span className="font-mono font-medium text-gray-600">
              {alert.triggeredTemperature}°C
            </span>
            <span>
              óptimo {alert.threshold.tOptMin}–{alert.threshold.tOptMax}°C
            </span>
            <span title={new Date(alert.openedAt).toLocaleString('es-CL')}>
              {timeAgo(alert.openedAt)}
            </span>
          </div>

          {alert.acknowledgedBy && (
            <p className="mt-1 text-xs text-gray-400">
              Revisado por <span className="text-gray-600">{alert.acknowledgedBy}</span>
            </p>
          )}
        </div>

        <button
          onClick={() => onLocate(alert.pointId)}
          className="shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
          title="Localizar en mapa"
          aria-label="Localizar estación en mapa"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
          </svg>
        </button>
      </div>

      {!isClosed && (
        <div className="mt-3 flex gap-2">
          {alert.lifecycle === 'OPEN' && (
            <button
              onClick={() => onAcknowledge(alert.id)}
              className="flex-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100"
            >
              Tomar revisión
            </button>
          )}
          <button
            onClick={() => onResolve(alert.id)}
            className="flex-1 rounded-lg border border-green-300 bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700 transition-colors hover:bg-green-100"
          >
            Resolver
          </button>
        </div>
      )}
    </article>
  )
}
