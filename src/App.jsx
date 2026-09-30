import { useEffect, useMemo, useState } from 'react'

const today = new Date()
const iso = (d) => d.toISOString().slice(0, 10)

async function api(path) {
  const response = await fetch(path)
  const data = await response.json()
  if (!response.ok || data?.error) throw new Error(data?.error || 'Request failed')
  return data
}

function MatchCard({ match, onAnalyze }) {
  const home = match.localTeam?.[0] || {}
  const away = match.awayTeam?.[0] || {}
  const time = match.match_time || match.event_date?.slice(11, 16) || '--:--'
  return (
    <article className="match-card">
      <div className="match-meta">
        <span>{match.league_name || 'Football'}</span>
        <span>{time}</span>
      </div>
      <div className="teams">
        <div className="team">
          <div className="crest">{(home.team_name || 'H').slice(0, 1)}</div>
          <strong>{home.team_name || 'Home Team'}</strong>
          <small>Home</small>
        </div>
        <div className="vs">VS</div>
        <div className="team">
          <div className="crest">{(away.team_name || 'A').slice(0, 1)}</div>
          <strong>{away.team_name || 'Away Team'}</strong>
          <small>Away</small>
        </div>
      </div>
      <button className="secondary-button" onClick={() => onAnalyze(match)}>
        View analysis →
      </button>
    </article>
  )
}

function App() {
  const [page, setPage] = useState('dashboard')
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedMatch, setSelectedMatch] = useState(null)
  const [date, setDate] = useState(iso(today))

  useEffect(() => {
    loadEvents()
  }, [date])

  async function loadEvents() {
    setLoading(true)
    setError('')
    try {
      const data = await api(`/api/events?from=${date}&to=${date}`)
      setEvents(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const headline = useMemo(() => events.slice(0, 3), [events])

  function analyze(match) {
    setSelectedMatch(match)
    setPage('analysis')
  }

  return (
    <div className="app">
      <header className="nav">
        <button className="brand" onClick={() => setPage('dashboard')}>
          <span className="brand-mark">T</span>
          <span>Team<span>Predict</span></span>
        </button>
        <nav>
          {['dashboard', 'matches', 'teams', 'leagues'].map(item => (
            <button key={item} className={page === item ? 'nav-link active' : 'nav-link'} onClick={() => setPage(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </nav>
        <div className="status"><span /> Live data</div>
      </header>

      <main>
        {page === 'dashboard' && (
          <>
            <section className="hero">
              <div>
                <p className="eyebrow">FOOTBALL INTELLIGENCE</p>
                <h1>See the game<br /><em>before it starts.</em></h1>
                <p className="hero-copy">TeamPredict turns match data into clear team-performance insights and forecasts.</p>
                <button className="primary-button" onClick={() => setPage('matches')}>Explore matches →</button>
              </div>
              <div className="hero-panel">
                <div className="panel-label">TODAY'S SIGNAL</div>
                <div className="signal-row"><span>Matches available</span><strong>{events.length}</strong></div>
                <div className="signal-row"><span>Data source</span><strong>API-Football</strong></div>
                <div className="signal-row"><span>Analysis engine</span><strong>TeamPredict</strong></div>
              </div>
            </section>

            <section className="section">
              <div className="section-head">
                <div><p className="eyebrow">TODAY</p><h2>Featured matches</h2></div>
                <button className="text-button" onClick={() => setPage('matches')}>View all →</button>
              </div>
              {loading && <div className="empty">Loading today's fixtures…</div>}
              {error && <div className="error">{error}</div>}
              {!loading && !error && (
                <div className="match-grid">
                  {headline.map((match, i) => <MatchCard key={match.match_id || i} match={match} onAnalyze={analyze} />)}
                  {!headline.length && <div className="empty">No fixtures returned for this date.</div>}
                </div>
              )}
            </section>
          </>
        )}

        {page === 'matches' && (
          <section className="page-section">
            <div className="page-heading"><p className="eyebrow">MATCH CENTRE</p><h1>Fixtures & analysis</h1><p>Browse matches and open any fixture for deeper analysis.</p></div>
            <div className="filters">
              <label>Date <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
            </div>
            {loading && <div className="empty">Loading fixtures…</div>}
            {error && <div className="error">{error}</div>}
            {!loading && !error && <div className="match-grid">{events.map((match, i) => <MatchCard key={match.match_id || i} match={match} onAnalyze={analyze} />)}</div>}
          </section>
        )}

        {page === 'analysis' && (
          <section className="page-section">
            <button className="back-button" onClick={() => setPage('matches')}>← Back to matches</button>
            <div className="page-heading"><p className="eyebrow">MATCH ANALYSIS</p><h1>{selectedMatch?.localTeam?.[0]?.team_name || 'Home'} <span>vs</span> {selectedMatch?.awayTeam?.[0]?.team_name || 'Away'}</h1><p>This is the Version 1 analysis shell. The next layer will calculate TeamPredict's form, H2H and forecast metrics.</p></div>
            <div className="analysis-grid">
              {['Recent form','Home / away','Goals','H2H','League position','TeamPredict forecast'].map((title, i) => (
                <div className={i === 5 ? 'metric-card featured' : 'metric-card'} key={title}>
                  <span>{title}</span><strong>{i === 5 ? 'Coming next' : 'Data layer'}</strong><small>Ready for API-backed analysis</small>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'teams' && <Placeholder title="Teams" text="Team profiles, recent results and performance trends are the next data layer." />}
        {page === 'leagues' && <Placeholder title="Leagues" text="League standings, fixtures and competition-level trends will appear here." />}
      </main>

      <footer><span>© {new Date().getFullYear()} TeamPredict</span><span>Data-driven football performance analytics</span></footer>
    </div>
  )
}

function Placeholder({ title, text }) {
  return <section className="page-section"><div className="page-heading"><p className="eyebrow">TEAM PREDICT</p><h1>{title}</h1><p>{text}</p></div><div className="empty large">Module ready for the next development phase.</div></section>
}

export default App
