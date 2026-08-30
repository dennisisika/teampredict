import 'dotenv/config'
import express from 'express'
import cors from 'cors'

const app = express()
const port = process.env.PORT || 3001
const apiBase = 'https://v3.football.api-sports.io'

app.use(cors())

async function footballApi(path, params = {}) {
  if (!process.env.FOOTBALL_API_KEY) {
    throw new Error('FOOTBALL_API_KEY is not configured.')
  }
  const query = new URLSearchParams(params)
  const response = await fetch(`${apiBase}${path}?${query}`, {
    headers: { 'x-apisports-key': process.env.FOOTBALL_API_KEY }
  })
  if (!response.ok) throw new Error(`Football API request failed (${response.status}).`)
  const data = await response.json()
  if (data.errors && Object.keys(data.errors).length) throw new Error(JSON.stringify(data.errors))
  return data.response
}

app.get('/api/health', (_request, response) => {
  response.json({ ready: Boolean(process.env.FOOTBALL_API_KEY) })
})

app.get('/api/fixtures', async (request, response) => {
  try {
    const fixtures = await footballApi('/fixtures', {
      league: request.query.league || '39',
      season: request.query.season || '2025',
      next: request.query.next || '6'
    })
    response.json(fixtures)
  } catch (error) {
    response.status(502).json({ error: error.message })
  }
})

app.get('/api/standings', async (request, response) => {
  try {
    const standings = await footballApi('/standings', {
      league: request.query.league || '39',
      season: request.query.season || '2025'
    })
    response.json(standings)
  } catch (error) {
    response.status(502).json({ error: error.message })
  }
})

app.listen(port, () => console.log(`TeamPredict API running on ${port}`))
