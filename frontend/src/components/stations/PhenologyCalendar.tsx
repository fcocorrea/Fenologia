import type { StageCode } from '../../types'
import { STAGE_META } from '../../types'

interface MonthData {
  month: number
  label: string
  stages: StageCode[]
}

interface Props {
  cropName: string
  countryName: string
  currentMonth: number
}

const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

// Hardcoded phenological calendar examples — in production this comes from MASTER_LARGO.csv via API
const MOCK_CALENDARS: Record<string, Record<number, StageCode[]>> = {
  'Arándano-Chile': {
    1: ['COS'], 2: ['COS'], 3: ['COS'], 4: [], 5: ['INV'], 6: ['INV'],
    7: ['INV'], 8: ['BROT'], 9: ['FLO'], 10: ['DES'], 11: ['DES', 'PIN'], 12: ['COS'],
  },
  'Mango-México': {
    1: ['INV'], 2: ['BROT'], 3: ['FLO'], 4: ['FLO', 'DES'], 5: ['DES'],
    6: ['DES', 'COS'], 7: ['COS'], 8: ['VEG'], 9: ['VEG'], 10: ['VEG'], 11: ['INV'], 12: ['INV'],
  },
  'Tomate-Italia': {
    1: [], 2: [], 3: ['SIEM'], 4: ['VEG'], 5: ['VEG', 'FLO'], 6: ['FLO', 'DES'],
    7: ['DES', 'COS'], 8: ['COS'], 9: ['COS'], 10: [], 11: [], 12: [],
  },
}

function getStageColor(stages: StageCode[]): string {
  if (stages.length === 0) return '#f3f4f6'
  const dominant = stages.reduce((best, s) =>
    STAGE_META[s].criticalityRank > STAGE_META[best].criticalityRank ? s : best,
  )
  const colorMap: Record<StageCode, string> = {
    FLO: '#fbbf24', DES: '#34d399', BROT: '#60a5fa', PIN: '#f472b6',
    COS: '#a78bfa', VEG: '#86efac', SIEM: '#fed7aa', BULBO: '#fde68a',
    BOTON: '#fdba74', INV: '#e5e7eb', PROD: '#c4b5fd',
  }
  return colorMap[dominant] ?? '#e5e7eb'
}

export function PhenologyCalendar({ cropName, countryName, currentMonth }: Props) {
  const calendarKey = `${cropName}-${countryName}`
  const calendar = MOCK_CALENDARS[calendarKey]

  const months: MonthData[] = MONTHS_SHORT.map((label, i) => ({
    month: i + 1,
    label,
    stages: calendar?.[i + 1] ?? [],
  }))

  return (
    <section aria-labelledby="calendar-heading">
      <h3 id="calendar-heading" className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-400">
        Calendario fenológico anual
      </h3>

      <div className="grid grid-cols-12 gap-1">
        {months.map(({ month, label, stages }) => {
          const isCurrentMonth = month === currentMonth
          const color = getStageColor(stages)
          const isEmpty = stages.length === 0

          return (
            <div
              key={month}
              title={stages.length > 0 ? stages.map((s) => STAGE_META[s].description).join(', ') : 'Fuera de temporada'}
              className={`relative flex flex-col items-center rounded-md py-2 transition-transform hover:scale-105 ${
                isCurrentMonth ? 'ring-2 ring-green-500 ring-offset-1' : ''
              }`}
              style={{ backgroundColor: color, opacity: isEmpty ? 0.4 : 1 }}
            >
              <span className="text-[9px] font-semibold text-gray-700">{label}</span>
              {stages.length > 0 && (
                <span className="mt-0.5 text-[8px] font-bold text-gray-800">
                  {stages[0]}
                </span>
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {Array.from(new Set(months.flatMap((m) => m.stages))).map((code) => (
          <div key={code} className="flex items-center gap-1 text-xs text-gray-600">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{
                backgroundColor: getStageColor([code]),
              }}
              aria-hidden="true"
            />
            {code} · {STAGE_META[code].description}
          </div>
        ))}
      </div>
    </section>
  )
}
