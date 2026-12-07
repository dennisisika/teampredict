# TeamPredict

Football forecasting and performance analytics platform.

## Football data providers

TeamPredict uses Bzzoiro for live scores and retains the existing API-Football integration for fixtures and match analysis.

Create a local `.env` file with the relevant provider credentials:

```env
BSD_API_TOKEN=your_bzzoiro_token_here
FOOTBALL_API_KEY=your_existing_apifootball_key_here
FOOTBALL_API_BASE=https://apiv3.apifootball.com
PORT=3001
API_CACHE_TTL_MS=300000
```

Never commit `.env`. The Bzzoiro token is sent server-side using `Authorization: Token ...`; it is never exposed to the browser.

For hosted deployments, configure `BSD_API_TOKEN` in the hosting provider's runtime environment variables. A GitHub Actions/repository secret is not automatically passed to a deployed Node.js process unless the deployment workflow explicitly injects it.

## Backend endpoints

- `GET /api/health`
- `GET /api/live` — Bzzoiro live fixtures, cached for 15 seconds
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
