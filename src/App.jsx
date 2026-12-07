import { useEffect, useMemo, useState } from 'react'

const today = new Date()
const iso = (d) => d.toISOString().slice(0, 10)

async function api(path) {
  const response = await fetch(path)
  const data = await response.json()
  if (!response.ok || data?.error) throw new Error(data?.error || 'Request failed')
  return data
}

const list = (x) => Array.isArray(x) ? x : []
const teams = (match) => [match.localTeam?.[0] || {}, match.awayTeam?.[0] || {}]
const score = (match, home) => Number(home ? match.match_hometeam_score : match.match_awayteam_score)
const completed = (m) => Number.isFinite(score(m, true)) && Number.isFinite(score(m, false))
const teamId = (team) => team.team_key || team.team_id
const dateOf = (m) => m.match_date || m.event_date || ''

function summarize(matches, id, isHome) {
  const played = list(matches).filter(completed).filter(m => teams(m).some(t => String(teamId(t)) === String(id)))
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a))).slice(0, 5)
  const results = played.map(m => {
    const homeSide = String(teamId(teams(m)[0])) === String(id)
    const gf = score(m, homeSide), ga = score(m, !homeSide)
    return { result: gf > ga ? 'W' : gf === ga ? 'D' : 'L', gf, ga, date: dateOf(m) }
  })
  return { played: results, avgFor: results.length ? results.reduce((n, x) => n + x.gf, 0) / results.length : null,
    avgAgainst: results.length ? results.reduce((n, x) => n + x.ga, 0) / results.length : null,
    points: results.reduce((n, x) => n + (x.result === 'W' ? 3 : x.result === 'D' ? 1 : 0), 0) }
}

function forecast(home, away) {
  if (!home.played.length || !away.played.length) return null
  const homeGoals = Math.max(.25, (home.avgFor + away.avgAgainst) / 2 * 1.08)
  const awayGoals = Math.max(.25, (away.avgFor + home.avgAgainst) / 2 * .92)
  const outcomes = [0, 0, 0]
  const poisson = (lambda, goals) => Math.exp(-lambda) * lambda ** goals / factorial(goals)
  for (let h = 0; h <= 6; h++) for (let a = 0; a <= 6; a++) {
    const p = poisson(homeGoals, h) * poisson(awayGoals, a)
    outcomes[h > a ? 0 : h === a ? 1 : 2] += p
  }
  const total = outcomes.reduce((a, b) => a + b, 0)
  return outcomes.map(x => Math.round(x / total * 100))
}
const factorial = (n) => n < 2 ? 1 : n * factorial(n - 1)

function LiveMatchCard({ match }) {
  const home = match.home_team || match.home || match.homeTeam || {}
  const away = match.away_team || match.away || match.awayTeam || {}
  const homeName = typeof home === 'string' ? home : home.name || home.team_name || match.home_team_name || 'Home'
  const awayName = typeof away === 'string' ? away : away.name || away.team_name || match.away_team_name || 'Away'
  const homeScore = match.home_score ?? match.score?.home ?? match.match_hometeam_score ?? '–'
  const awayScore = match.away_score ?? match.score?.away ?? match.match_awayteam_score ?? '–'
  const minute = match.current_minute ?? match.minute ?? match.time?.minute
  const period = match.period || match.status_detail || match.status || 'LIVE'
  return <article className="live-card">
    <div className="live-meta"><span className="live-dot" /> <span>{String(period).replaceAll('_', ' ')}</span><span>{minute != null ? minute + "'" : 'LIVE'}</span></div>
    <div className="live-score-row"><strong>{homeName}</strong><b>{homeScore} – {awayScore}</b><strong>{awayName}</strong></div>
    <small>{match.league_name || match.competition_name || match.league?.name || 'Football'}</small>
  </article>
}
function MatchCard({ match, onAnalyze }) {
  const [home, away] = teams(match)
  const time = match.match_time || match.event_date?.slice(11, 16) || '--:--'
  return <article className="match-card"><div className="match-meta"><span>{match.league_name || 'Football'}</span><span>{time}</span></div>
    <div className="teams"><div className="team"><div className="crest">{(home.team_name || 'H').slice(0, 1)}</div><strong>{home.team_name || 'Home Team'}</strong><small>Home</small></div><div className="vs">VS</div><div className="team"><div className="crest">{(away.team_name || 'A').slice(0, 1)}</div><strong>{away.team_name || 'Away Team'}</strong><small>Away</small></div></div>
    <button className="secondary-button" onClick={() => onAnalyze(match)}>View analysis →</button></article>
}

function App() {
  const [page, setPage] = useState('dashboard')
  const [events, setEvents] = useState([])
  const [liveMatches, setLiveMatches] = useState([])
  const [liveLoading, setLiveLoading] = useState(true)
  const [liveError, setLiveError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedMatch, setSelectedMatch] = useState(null)
  const [date, setDate] = useState(iso(today))
  const [analysis, setAnalysis] = useState({ loading: false, error: '', home: null, away: null, h2h: [] })

  useEffect(() => { loadEvents() }, [date])
  useEffect(() => {
      let active = true
      const refresh = async () => {
        try {
          const data = await api('/api/live')
          const matches = Array.isArray(data) ? data : list(data?.results || data?.events || data?.data)
          if (active) { setLiveMatches(matches); setLiveError('') }
        } catch (err) { if (active) setLiveError(err.message) }
        finally { if (active) setLiveLoading(false) }
      }
      refresh()
      const timer = setInterval(refresh, 15000)
      return () => { active = false; clearInterval(timer) }
    }, [])
  useEffect(() => {
    if (page !== 'analysis' || !selectedMatch) return
    const [homeTeam, awayTeam] = teams(selectedMatch)
    const homeId = teamId(homeTeam), awayId = teamId(awayTeam)
    if (!homeId || !awayId) { setAnalysis({ loading: false, error: 'Team identifiers are missing from this fixture.', home: null, away: null, h2h: [] }); return }
    const from = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10)
    const to = iso(today)
    setAnalysis({ loading: true, error: '', home: null, away: null, h2h: [] })
    Promise.all([
      api(`/api/events?from=${from}&to=${to}&team_id=${encodeURIComponent(homeId)}`),
      api(`/api/events?from=${from}&to=${to}&team_id=${encodeURIComponent(awayId)}`),
      api(`/api/h2h?firstTeamId=${encodeURIComponent(homeId)}&secondTeamId=${encodeURIComponent(awayId)}&from=${from}&to=${to}`)
    ]).then(([h, a, head]) => {
      const h2h = Array.isArray(head) ? head : list(head?.firstTeam_VS_secondTeam || head?.H2H || head?.data)
      setAnalysis({ loading: false, error: '', home: summarize(h, homeId), away: summarize(a, awayId), h2h: h2h.filter(completed).slice(0, 5) })
    }).catch(err => setAnalysis({ loading: false, error: err.message, home: null, away: null, h2h: [] }))
  }, [page, selectedMatch])

  async function loadEvents() {
    setLoading(true); setError('')
    try { const data = await api(`/api/events?from=${date}&to=${date}`); setEvents(Array.isArray(data) ? data : []) }
    catch (err) { setError(err.message) } finally { setLoading(false) }
  }
  const headline = useMemo(() => events.slice(0, 3), [events])
  function analyze(match) { setSelectedMatch(match); setPage('analysis') }

  const [homeTeam, awayTeam] = selectedMatch ? teams(selectedMatch) : [{}, {}]
  const prediction = analysis.home && analysis.away ? forecast(analysis.home, analysis.away) : null
  const h2h = analysis.h2h
  return <div className="app">
    <header className="nav"><button className="brand" onClick={() => setPage('dashboard')}><span className="brand-mark">T</span><span>Team<span>Predict</span></span></button>
      <nav>{['dashboard', 'matches', 'teams', 'leagues'].map(item => <button key={item} className={page === item ? 'nav-link active' : 'nav-link'} onClick={() => setPage(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</nav><div className="status"><span /> {liveMatches.length} live</div></header>
    <main>
      {page === 'dashboard' && <><section className="hero"><div><p className="eyebrow">FOOTBALL INTELLIGENCE</p><h1>See the game<br/><em>before it starts.</em></h1><p className="hero-copy">TeamPredict turns match data into clear team-performance insights and forecasts.</p><button className="primary-button" onClick={() => setPage('matches')}>Explore matches →</button></div><div className="hero-panel"><div className="panel-label">TODAY'S SIGNAL</div><div className="signal-row"><span>Matches available</span><strong>{events.length}</strong></div><div className="signal-row"><span>Data source</span><strong>Bzzoiro + API-Football</strong></div><div className="signal-row"><span>Analysis engine</span><strong>TeamPredict</strong></div></div></section>
        <section className="section live-section">  <div className="section-head"><div><p className="eyebrow">LIVE CENTRE</p><h2>Live scores <span className="live-count">{liveMatches.length}</span></h2></div><span className="live-refresh">Auto-refresh · 15s</span></div>  {liveLoading && <div className="empty">Connecting to live scores…</div>}  {liveError && <div className="error">{liveError}</div>}  {!liveLoading && !liveError && <div className="live-grid">{liveMatches.map((m,i)=><LiveMatchCard key={m.id || m.event_id || i} match={m}/>)}{!liveMatches.length && <div className="empty">No matches are live right now.</div>}</div>}</section><section className="section"><div className="section-head"><div><p className="eyebrow">TODAY</p><h2>Featured matches</h2></div><button className="text-button" onClick={() => setPage('matches')}>View all →</button></div>{loading && <div className="empty">Loading today's fixtures…</div>}{error && <div className="error">{error}</div>}{!loading && !error && <div className="match-grid">{headline.map((m,i)=><MatchCard key={m.match_id||i} match={m} onAnalyze={analyze}/>)}{!headline.length&&<div className="empty">No fixtures returned for this date.</div>}</div>}</section></>}
      {page === 'matches' && <section className="page-section"><div className="page-heading"><p className="eyebrow">MATCH CENTRE</p><h1>Fixtures & analysis</h1><p>Browse matches and open any fixture for deeper analysis.</p></div><div className="filters"><label>Date <input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label></div>{loading&&<div className="empty">Loading fixtures…</div>}{error&&<div className="error">{error}</div>}{!loading&&!error&&<div className="match-grid">{events.map((m,i)=><MatchCard key={m.match_id||i} match={m} onAnalyze={analyze}/>)}</div>}</section>}
      {page === 'analysis' && <section className="page-section"><button className="back-button" onClick={()=>setPage('matches')}>← Back to matches</button><div className="page-heading"><p className="eyebrow">MATCH ANALYSIS</p><h1>{homeTeam.team_name||'Home'} <span>vs</span> {awayTeam.team_name||'Away'}</h1><p>Recent completed results from the last 120 days. TeamPredict's estimate uses goals from those results and is not a bookmaker forecast.</p></div>
        {analysis.loading&&<div className="empty">Gathering recent results and head-to-head data…</div>}{analysis.error&&<div className="error">{analysis.error}</div>}
        {!analysis.loading&&!analysis.error&&analysis.home&&<><div className="analysis-grid">
          <Metric title="Recent form" value={analysis.home.played.map(x=>x.result).join(' ')||'No recent results'} detail={`${homeTeam.team_name}: ${analysis.home.played.length} matches`}/>
          <Metric title="Recent form" value={analysis.away.played.map(x=>x.result).join(' ')||'No recent results'} detail={`${awayTeam.team_name}: ${analysis.away.played.length} matches`}/>
          <Metric title="Goals per match" value={`${analysis.home.avgFor?.toFixed(1) ?? '—'} scored · ${analysis.home.avgAgainst?.toFixed(1) ?? '—'} conceded`} detail={homeTeam.team_name}/>
          <Metric title="Goals per match" value={`${analysis.away.avgFor?.toFixed(1) ?? '—'} scored · ${analysis.away.avgAgainst?.toFixed(1) ?? '—'} conceded`} detail={awayTeam.team_name}/>
          <Metric title="Head to head" value={h2h.length ? `${h2h.length} recent meetings` : 'No recent meetings found'} detail={h2h.map(m=>`${teams(m)[0].team_name} ${m.match_hometeam_score}–${m.match_awayteam_score} ${teams(m)[1].team_name}`).join(' · ')}/>
          <div className="metric-card featured"><span>TeamPredict estimate</span>{prediction?<><strong>{prediction[0]}% · {prediction[1]}% · {prediction[2]}%</strong><small>Home win · Draw · Away win</small></>:<><strong>Not enough data</strong><small>At least one completed result per team is needed.</small></>}</div>
        </div><p className="model-note">Form: {analysis.home.points} points / 15 for {homeTeam.team_name}; {analysis.away.points} / 15 for {awayTeam.team_name}. Estimate uses a simple Poisson goal model with a modest home adjustment; small samples can be unreliable.</p></>}
      </section>}
      {page==='teams'&&<Placeholder title="Teams" text="Team profiles, recent results and performance trends are the next data layer."/>}{page==='leagues'&&<Placeholder title="Leagues" text="League standings, fixtures and competition-level trends will appear here."/>}
    </main><footer><span>© {new Date().getFullYear()} TeamPredict</span><span>Data-driven football performance analytics</span></footer>
  </div>
}
function Metric({title,value,detail}) { return <div className="metric-card"><span>{title}</span><strong>{value}</strong><small>{detail}</small></div> }
function Placeholder({title,text}) { return <section className="page-section"><div className="page-heading"><p className="eyebrow">TEAM PREDICT</p><h1>{title}</h1><p>{text}</p></div><div className="empty large">Module ready for the next development phase.</div></section> }
export default App
