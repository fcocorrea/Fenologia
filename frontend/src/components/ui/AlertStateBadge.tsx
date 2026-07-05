import type { AlertState } from '../../types'
import { ALERT_STATE_META } from '../../types'

interface Props {
  state: AlertState
  size?: 'sm' | 'md'
}

export function AlertStateBadge({ state, size = 'md' }: Props) {
  const meta = ALERT_STATE_META[state]
  const padding = size === 'sm' ? 'px-1.5 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium'

  return (
    <span className={`inline-flex items-center rounded-full ${padding} ${meta.bg} ${meta.color}`}>
      {meta.label}
    </span>
  )
}
