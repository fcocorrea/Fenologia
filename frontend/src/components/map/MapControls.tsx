import type { MapLayerConfig } from '../../types'
import { ALERT_STATE_META, type AlertState } from '../../types'

interface Props {
  config: MapLayerConfig
  onChange: (key: keyof MapLayerConfig, value: boolean) => void
}

const LEGEND_STATES: AlertState[] = [
  'CRITICAL_LOW',
  'WARNING_LOW',
  'OPTIMAL',
  'WARNING_HIGH',
  'CRITICAL_HIGH',
  'NO_DATA',
]

export function MapControls({ config, onChange }: Props) {
  return (
    <div className="absolute bottom-6 left-4 z-[400] flex flex-col gap-3">
      <div className="rounded-xl border border-gray-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Capas</p>
        <div className="flex flex-col gap-2">
          <Toggle
            label="Estaciones"
            checked={config.showStations}
            onChange={(v) => onChange('showStations', v)}
          />
          <Toggle
            label="Superficie IDW"
            checked={config.showGrid}
            onChange={(v) => onChange('showGrid', v)}
          />
          <Toggle
            label="Fuera de temporada"
            checked={config.showInactive}
            onChange={(v) => onChange('showInactive', v)}
          />
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Estado térmico</p>
        <ul className="flex flex-col gap-1.5">
          {LEGEND_STATES.map((state) => (
            <li key={state} className="flex items-center gap-2 text-xs text-gray-700">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: ALERT_STATE_META[state].mapColor }}
                aria-hidden="true"
              />
              {ALERT_STATE_META[state].label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 text-sm text-gray-700 select-none">
      {label}
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
          checked ? 'bg-green-600' : 'bg-gray-200'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-1'
          }`}
        />
      </button>
    </label>
  )
}
