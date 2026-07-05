const IS_DEMO = import.meta.env.VITE_DEMO_MODE === 'true'

export function DemoBanner() {
  if (!IS_DEMO) return null

  return (
    <div
      role="alert"
      className="flex items-center justify-center gap-2 bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-900"
    >
      <span aria-hidden="true">⚠</span>
      DEMO MODE — datos sintéticos activos. No usar en entorno de producción.
      <span aria-hidden="true">⚠</span>
    </div>
  )
}
