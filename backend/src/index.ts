import 'dotenv/config'
import { runDailyReport } from './reportService'
import { scheduleDailyAt } from './reportScheduler'
import { createApp } from './server'

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001

createApp().listen(PORT, () => {
  console.log(`Thermal threshold API listening on :${PORT}`)
})

scheduleDailyAt(9, 0, () => {
  runDailyReport()
    .then(({ path, stationCount }) => console.log(`[report] generated ${path} (${stationCount} estaciones)`))
    .catch((err) => console.error('[report] failed to generate daily report', err))
})
