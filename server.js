import 'dotenv/config'
import express from 'express'
import cors from 'cors'

const app = express()
const port = process.env.PORT || 3001
const apiBase = process.env.FOOTBALL_API_BASE || 'https://apiv3.apifootball.com'
const cache = new Map()
const CACHE_TTL_MS = Number(process.env.API_CACHE_TTL_MS || 5 * 60 * 1000)
const BSD_BASE = 'https://sports.bzzoiro.com/api/v2'
const LIVE_CACHE_TTL_MS = 15000
let liveCache = { createdAt: 0, value: null }

app.use(cors())
app.use(express.json())

function getCache(key) {
  const item = cache.get(key)
  if (!item || Date.now() - item.createdAt > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return item.value
}

function setCache(key, value) {
  cache.set(key, { createdAt: Date.now(), value })
  return value
}

async function footballApi(action, params = {}) {
  if (!process.env.FOOTBALL_API_KEY) {
    throw new Error('FOOTBALL_API_KEY is not configured.')
  }

  const query = new URLSearchParams({
    action,
    APIkey: process.env.FOOTBALL_API_KEY,
    ...Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
    )
  })

  const cacheKey = query.toString().replace(process.env.FOOTBALL_API_KEY, 'REDACTED')
  const cached = getCache(cacheKey)
  if (cached) return cached

  const response = await fetch(`${apiBase}/?${query}`)
  if (!response.ok) {
    throw new Error(`Football API request failed (${response.status}).`)
  }

  const data = await response.json()

  if (data.error) {
    throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error))
  }

  return setCache(cacheKey, data)
}

async function handleApi(request, response, action, params = {}) {
  try {
    response.json(await footballApi(action, params))
  } catch (error) {
    response.status(502).json({ error: error.message })
  }
}

app.get('/api/live', async (_request, response) => {
  try {
    if (!process.env.BSD_API_TOKEN) return response.status(503).json({ error: 'BSD_API_TOKEN is not configured on the server.' })
    if (liveCache.value && Date.now() - liveCache.createdAt < LIVE_CACHE_TTL_MS) {
      response.set('X-TeamPredict-Cache', 'HIT')
      return response.json(liveCache.value)
    }
    const upstream = await fetch(BSD_BASE + '/events/live/', {
      headers: { Authorization: 'Token ' + process.env.BSD_API_TOKEN, Accept: 'application/json' }
    })
    const payload = await upstream.json().catch(() => ({}))
    if (!upstream.ok) {
      const message = payload.detail || payload.error || ('Bzzoiro API request failed (' + upstream.status + ').')
      return response.status(upstream.status).json({ error: message, providerStatus: upstream.status })
    }
    liveCache = { createdAt: Date.now(), value: payload }
    response.set('X-TeamPredict-Cache', 'MISS')
    response.json(payload)
  } catch (error) {
    response.status(502).json({ error: error.message || 'Unable to retrieve live matches from Bzzoiro.' })
  }
})

app.get('/api/health', (_request, response) => {
  response.json({
    ready: Boolean(process.env.FOOTBALL_API_KEY || process.env.BSD_API_TOKEN),
    provider: 'Bzzoiro + API-Football fixtures',
    liveReady: Boolean(process.env.BSD_API_TOKEN),
    liveCacheTtlMs: LIVE_CACHE_TTL_MS,
    cacheTtlMs: CACHE_TTL_MS
  })
})

app.get('/api/countries', (request, response) =>
  handleApi(request, response, 'get_countries')
)

app.get('/api/leagues', (request, response) =>
  handleApi(request, response, 'get_leagues', {
    country_id: request.query.country_id
  })
)

app.get('/api/teams', (request, response) =>
  handleApi(request, response, 'get_teams', {
    team_id: request.query.team_id,
    league_id: request.query.league_id
  })
)

app.get('/api/events', (request, response) =>
  handleApi(request, response, 'get_events', {
    from: request.query.from,
    to: request.query.to,
    league_id: request.query.league_id,
    team_id: request.query.team_id,
    match_id: request.query.match_id
  })
)

app.get('/api/predictions', (request, response) =>
  handleApi(request, response, 'get_predictions', {
    from: request.query.from,
    to: request.query.to,
    country_id: request.query.country_id,
    league_id: request.query.league_id,
    match_id: request.query.match_id
  })
)

app.get('/api/h2h', (request, response) =>
  handleApi(request, response, 'get_H2H', {
    firstTeamId: request.query.firstTeamId,
    secondTeamId: request.query.secondTeamId,
    from: request.query.from,
    to: request.query.to,
    league_id: request.query.league_id
  })
)

app.get('/api/statistics', (request, response) =>
  handleApi(request, response, 'get_statistics', {
    match_id: request.query.match_id,
    team_id: request.query.team_id,
    player_id: request.query.player_id
  })
)

app.get('/api/lineups', (request, response) =>
  handleApi(request, response, 'get_lineups', {
    match_id: request.query.match_id
  })
)

app.get('/api/odds', (request, response) =>
  handleApi(request, response, 'get_odds', {
    match_id: request.query.match_id
  })
)

app.listen(port, () => console.log(`TeamPredict API running on port ${port}`))
