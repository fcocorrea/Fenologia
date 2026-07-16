import cors from 'cors'
import express, { type Express } from 'express'
import { appendAlerts, type AlertLogRecord } from './alertsLog'
import { runDailyReport } from './reportService'
import { InMemoryThermalThresholdRepository, type ThermalThresholdRepository } from './thermalThresholdRepository'
import { THERMAL_THRESHOLD_SEED } from './thermalThresholds.data'
import { PHENOLOGY_MODELS, STAGE_CODES, type PhenologyModel, type StageCode } from './types'

export function createApp(
  repository: ThermalThresholdRepository = new InMemoryThermalThresholdRepository(THERMAL_THRESHOLD_SEED),
): Express {
  const app = express()
  app.use(cors())
  app.use(express.json())

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.get('/api/thresholds', (req, res) => {
    const { model, stage, countryId } = req.query

    if (typeof model !== 'string' || !PHENOLOGY_MODELS.includes(model as PhenologyModel)) {
      res.status(400).json({ error: `model must be one of: ${PHENOLOGY_MODELS.join(', ')}` })
      return
    }
    if (typeof stage !== 'string' || !STAGE_CODES.includes(stage as StageCode)) {
      res.status(400).json({ error: `stage must be one of: ${STAGE_CODES.join(', ')}` })
      return
    }

    let parsedCountryId: number | null = null
    if (typeof countryId === 'string' && countryId !== '') {
      parsedCountryId = Number(countryId)
      if (Number.isNaN(parsedCountryId)) {
        res.status(400).json({ error: 'countryId must be a number' })
        return
      }
    }

    const result = repository.get(model as PhenologyModel, stage as StageCode, parsedCountryId)
    if (!result) {
      res.status(404).json({ error: `No threshold found for model=${model} stage=${stage}` })
      return
    }

    res.json(result)
  })

  app.post('/api/alerts/log', (req, res) => {
    const { alerts } = req.body as { alerts?: AlertLogRecord[] }
    if (!Array.isArray(alerts)) {
      res.status(400).json({ error: 'alerts must be an array' })
      return
    }

    const result = appendAlerts(alerts)
    res.json(result)
  })

  app.post('/api/reports/generate', async (_req, res) => {
    try {
      const result = await runDailyReport()
      res.json(result)
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate report' })
    }
  })

  return app
}
