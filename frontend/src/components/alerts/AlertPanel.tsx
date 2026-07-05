import type { Alert, AlertFilters } from '../../types'
import { AlertFiltersBar } from './AlertFilters'
import { AlertCard } from './AlertCard'

interface Props {
  alerts: Alert[]
  filters: AlertFilters
  onFilterChange: (f: AlertFilters) => void
  onAcknowledge: (id: string) => void
  onResolve: (id: string) => void
  onLocate: (pointId: string) => void
  openCount: number
  criticalCount: number
}

export function AlertPanel({
  alerts,
  filters,
  onFilterChange,
  onAcknowledge,
  onResolve,
  onLocate,
  openCount,
  criticalCount,
}: Props) {
  return (
    <aside className="flex h-full flex-col border-l border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Panel de alertas</h2>
          <p className="mt-0.5 text-xs text-gray-500">
            {openCount} abiertas · {criticalCount} críticas
          </p>
        </div>
        {criticalCount > 0 && (
          <span className="flex h-6 w-6 animate-pulse items-center justify-center rounded-full bg-red-100 text-xs font-bold text-red-600">
            {criticalCount}
          </span>
        )}
      </div>

      <AlertFiltersBar filters={filters} onChange={onFilterChange} />

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {alerts.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-sm text-gray-400">
            Sin alertas para los filtros seleccionados
          </div>
        ) : (
          alerts.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onAcknowledge={onAcknowledge}
              onResolve={onResolve}
              onLocate={onLocate}
            />
          ))
        )}
      </div>
    </aside>
  )
}
