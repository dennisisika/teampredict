# TeamPredict

Football forecasting and performance analytics platform.

## API-Football integration

TeamPredict keeps the API key on the server and uses the API-Football endpoint documented for this project.

Create a local `.env` file:

```env
FOOTBALL_API_KEY=your_api_key_here
FOOTBALL_API_BASE=https://apiv3.apifootball.com
PORT=3001
API_CACHE_TTL_MS=300000
```

Never commit `.env`.

## Backend endpoints

- `GET /api/health`
- `GET /api/countries`
- `GET /api/leagues?country_id=...`
- `GET /api/teams?league_id=...` or `/api/teams?team_id=...`
- `GET /api/events?from=YYYY-MM-DD&to=YYYY-MM-DD&league_id=...`
- `GET /api/predictions?from=YYYY-MM-DD&to=YYYY-MM-DD&league_id=...`
- `GET /api/h2h?firstTeamId=...&secondTeamId=...`
- `GET /api/statistics?match_id=...`
- `GET /api/lineups?match_id=...`
- `GET /api/odds?match_id=...`

Responses are cached in memory for the configured TTL to reduce repeated API calls.

## Development

```bash
npm install
npm run dev
```

The API server runs on port 3001 by default.
