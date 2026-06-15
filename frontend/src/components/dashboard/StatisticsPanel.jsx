import { useCallback, useEffect, useState } from 'react'
import { getLobbyStats } from '../../sportlinkApi.js'
import { isSessionExpiredError } from '../../utils/tokenUtils.js'

const REFRESH_INTERVAL_MS = 30_000

function formatUpdatedAt(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function StatRank({ rank }) {
  return <span className="stats-rank">#{rank}</span>
}

export default function StatisticsPanel({ visibleCommunityIds = [] }) {
  const [stats, setStats] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const loadStats = useCallback(async () => {
    setError('')
    try {
      const response = await getLobbyStats({ visibleCommunityIds })
      setStats(response)
    } catch (loadError) {
      if (!isSessionExpiredError(loadError.message)) {
        setError(loadError.message)
      }
    } finally {
      setIsLoading(false)
    }
  }, [visibleCommunityIds])

  useEffect(() => {
    setIsLoading(true)
    loadStats()
  }, [loadStats])

  useEffect(() => {
    const intervalId = window.setInterval(loadStats, REFRESH_INTERVAL_MS)
    return () => window.clearInterval(intervalId)
  }, [loadStats])

  const popularSports = stats?.popularSports ?? []
  const populatedAreas = stats?.populatedAreas ?? []
  const updatedAt = formatUpdatedAt(stats?.generatedAt)

  return (
    <div className="dashboard-panel statistics-panel">
      <header className="dashboard-panel__header">
        <div className="statistics-panel__header-row">
          <div>
            <h2>Statistics</h2>
            <p className="dashboard-panel__subtitle">
              All-time sport rankings and live area activity from active lobbies.
            </p>
          </div>
          <button
            type="button"
            className="statistics-panel__refresh"
            onClick={() => {
              setIsLoading(true)
              loadStats()
            }}
            disabled={isLoading}
          >
            {isLoading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        {updatedAt && <p className="statistics-panel__updated">Last updated at {updatedAt}</p>}
      </header>

      {error && <p className="message error">{error}</p>}

      <section className="card dashboard-panel__card statistics-panel__card">
        <h3>Most popular sports</h3>
        <p className="statistics-panel__hint">
          Top 5 sports of all time, ranked by unique players who joined lobbies, then by total lobby count.
        </p>

        {isLoading && !stats ? (
          <p className="dashboard-panel__placeholder">Loading statistics…</p>
        ) : popularSports.length === 0 ? (
          <p className="dashboard-panel__placeholder">No lobby history yet.</p>
        ) : (
          <ol className="statistics-list">
            {popularSports.map((item) => (
              <li key={item.sport} className="statistics-list__item">
                <div className="statistics-list__main">
                  <StatRank rank={item.rank} />
                  <span className="statistics-list__title">{item.sport}</span>
                </div>
                <div className="statistics-list__metrics">
                  <span className="statistics-metric">
                    <strong>{item.totalPeople}</strong> {item.totalPeople === 1 ? 'player' : 'players'}
                  </span>
                  <span className="statistics-metric">
                    <strong>{item.lobbyCount}</strong> {item.lobbyCount === 1 ? 'lobby' : 'lobbies'}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="card dashboard-panel__card statistics-panel__card">
        <h3>Most populated areas</h3>
        <p className="statistics-panel__hint">
          Top 5 locations with the most players in active lobbies right now, with sport breakdown.
        </p>

        {isLoading && !stats ? (
          <p className="dashboard-panel__placeholder">Loading statistics…</p>
        ) : populatedAreas.length === 0 ? (
          <p className="dashboard-panel__placeholder">No active lobbies right now.</p>
        ) : (
          <div className="statistics-areas">
            {populatedAreas.map((area) => (
              <article key={area.location} className="statistics-area-card">
                <div className="statistics-area-card__header">
                  <div className="statistics-area-card__title-row">
                    <StatRank rank={area.rank} />
                    <h4>{area.location}</h4>
                  </div>
                  <div className="statistics-list__metrics">
                    <span className="statistics-metric">
                      <strong>{area.totalPeople}</strong> people
                    </span>
                    <span className="statistics-metric">
                      <strong>{area.lobbyCount}</strong> {area.lobbyCount === 1 ? 'lobby' : 'lobbies'}
                    </span>
                  </div>
                </div>

                {area.sports?.length > 0 && (
                  <ul className="statistics-area-card__sports">
                    {area.sports.map((sportItem) => (
                      <li key={`${area.location}-${sportItem.sport}`}>
                        <span className="statistics-area-card__sport-name">{sportItem.sport}</span>
                        <span className="statistics-area-card__sport-metrics">
                          {sportItem.totalPeople} people · {sportItem.lobbyCount}{' '}
                          {sportItem.lobbyCount === 1 ? 'lobby' : 'lobbies'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
