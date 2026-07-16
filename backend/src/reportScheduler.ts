const DAY_MS = 24 * 60 * 60 * 1000

function msUntilNext(hour: number, minute: number): number {
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0)
  if (next <= now) next.setDate(next.getDate() + 1)
  return next.getTime() - now.getTime()
}

// ponytail: a single fixed daily trigger doesn't need a cron library — setTimeout to the
// next occurrence, then setInterval every 24h. Runs in the server's local timezone.
export function scheduleDailyAt(hour: number, minute: number, task: () => void): void {
  setTimeout(() => {
    task()
    setInterval(task, DAY_MS)
  }, msUntilNext(hour, minute))
}
