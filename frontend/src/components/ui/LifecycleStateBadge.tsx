import type { AlertLifecycleState } from '../../types'
import { LIFECYCLE_META } from '../../types'

interface Props {
  state: AlertLifecycleState
}

export function LifecycleStateBadge({ state }: Props) {
  const meta = LIFECYCLE_META[state]

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${meta.bg} ${meta.color}`}
    >
      {meta.label}
    </span>
  )
}
