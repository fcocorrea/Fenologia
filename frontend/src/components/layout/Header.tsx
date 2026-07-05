import type { WeatherStatus } from '../../hooks/useWeatherReadings'

interface Props {
  activeStations: number
  openAlerts: number
  criticalAlerts: number
  currentMonth: number
  onMonthChange: (month: number) => void
  weatherStatus: WeatherStatus
  lastFetchedAt: Date | null
  onRefresh: () => void
}

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

export function Header({ activeStations, openAlerts, criticalAlerts, currentMonth, onMonthChange, weatherStatus, lastFetchedAt, onRefresh }: Props) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-6">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-600">
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white" aria-hidden="true">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z" />
          </svg>
        </div>
        <div>
          <h1 className="text-sm font-semibold leading-none text-gray-900">
            Crop Climate Monitor
          </h1>
          <p className="text-xs leading-none text-gray-500 mt-0.5">AgroFenología Global</p>
        </div>
      </div>

      <nav className="flex items-center gap-6" aria-label="Estadísticas globales">
        <Stat label="Estaciones activas" value={activeStations} color="text-gray-900" />
        <Stat label="Alertas abiertas" value={openAlerts} color={openAlerts > 0 ? 'text-amber-600' : 'text-gray-900'} />
        <Stat label="Alertas críticas" value={criticalAlerts} color={criticalAlerts > 0 ? 'text-red-600' : 'text-gray-900'} pulse={criticalAlerts > 0} />
      </nav>

      <div className="flex items-center gap-4">
        <WeatherStatusIndicator status={weatherStatus} lastFetchedAt={lastFetchedAt} onRefresh={onRefresh} />
        <label htmlFor="month-select" className="text-xs text-gray-500">
          Mes fenológico
        </label>
        <select
          id="month-select"
          value={currentMonth}
          onChange={(e) => onMonthChange(Number(e.target.value))}
          className="rounded-md border border-gray-200 bg-white py-1.5 pl-2 pr-7 text-sm text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500"
        >
          {MONTHS.map((name, idx) => (
            <option key={name} value={idx + 1}>
              {name}
            </option>
          ))}
        </select>
      </div>
    </header>
  )
}

function WeatherStatusIndicator({
  status,
  lastFetchedAt,
  onRefresh,
}: {
  status: WeatherStatus
  lastFetchedAt: Date | null
  onRefresh: () => void
}) {
  const timeLabel = lastFetchedAt
    ? lastFetchedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null

  const config = {
    loading: { dot: 'bg-amber-400 animate-pulse', label: 'Conectando…' },
    live: { dot: 'bg-green-500', label: timeLabel ? `Open-Meteo · ${timeLabel}` : 'Open-Meteo' },
    error: { dot: 'bg-red-500', label: 'Error de datos' },
  }[status]

  return (
    <button
      onClick={onRefresh}
      title="Actualizar datos climáticos"
      className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 transition-colors"
    >
      <span className={`h-2 w-2 rounded-full ${config.dot}`} />
      {config.label}
    </button>
  )
}

function Stat({
  label,
  value,
  color,
  pulse,
}: {
  label: string
  value: number
  color: string
  pulse?: boolean
}) {
  return (
    <div className="text-center">
      <div className={`flex items-center justify-center gap-1 text-lg font-bold tabular-nums ${color}`}>
        {pulse && value > 0 && (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
        )}
        {value}
      </div>
      <div className="text-xs text-gray-400">{label}</div>
    </div>
  )
}
