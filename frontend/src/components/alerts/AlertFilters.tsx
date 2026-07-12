import type { AlertFilters } from '../../types'

interface Props {
  filters: AlertFilters
  onChange: (filters: AlertFilters) => void
}

export function AlertFiltersBar({ filters, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-3">
      <div className="flex gap-1">
        {(['ALL', 'CRITICAL', 'WARNING'] as const).map((sev) => (
          <button
            key={sev}
            onClick={() => onChange({ ...filters, severity: sev })}
            className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
              filters.severity === sev
                ? sev === 'CRITICAL'
                  ? 'bg-red-600 text-white'
                  : sev === 'WARNING'
                    ? 'bg-amber-500 text-white'
                    : 'bg-gray-900 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {sev === 'ALL' ? 'Todas' : sev === 'CRITICAL' ? 'Crítico' : 'Aviso'}
          </button>
        ))}
      </div>

      <input
        type="search"
        placeholder="Filtrar por país…"
        value={filters.country}
        onChange={(e) => onChange({ ...filters, country: e.target.value })}
        className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-green-500"
      />
    </div>
  )
}
