import { createApp } from './server'

const PORT = process.env.PORT ? Number(process.env.PORT) : 3001

createApp().listen(PORT, () => {
  console.log(`Thermal threshold API listening on :${PORT}`)
})
