import { lobbyMatchesPreferences } from '../../utils/sportLabels.js'

export default function LobbiesPanel({
  user,
  canCreateLobby,
  availableSports,
  createLobbyForm,
  onUpdateForm,
  onCreateLobby,
  filters,
  onUpdateFilter,
  activeLobbies,
  isLoadingLobbies,
  onRefresh,
  onJoin,
  onLeave,
  onOpenChat,
}) {
  return (
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Lobbies</h2>
        <p className="dashboard-panel__subtitle">Discover sports sessions and join or host a game.</p>
      </header>

      <section className="card">
        <h3>Create lobby</h3>
        <form onSubmit={onCreateLobby} className="form dashboard-lobby-form">
          <select
            value={createLobbyForm.sport}
            onChange={(event) => onUpdateForm('sport', event.target.value)}
            required
            disabled={!canCreateLobby}
          >
            <option value="">Sport</option>
            {availableSports.map((sport) => (
              <option key={sport.code} value={sport.displayName}>
                {sport.displayName}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Location"
            value={createLobbyForm.location}
            onChange={(event) => onUpdateForm('location', event.target.value)}
            required
            disabled={!canCreateLobby}
          />
          <input
            type="datetime-local"
            value={createLobbyForm.dateTime}
            onChange={(event) => onUpdateForm('dateTime', event.target.value)}
            required
            disabled={!canCreateLobby}
          />
          <input
            type="number"
            min="1"
            placeholder="Max players"
            value={createLobbyForm.maxPlayers}
            onChange={(event) => onUpdateForm('maxPlayers', event.target.value)}
            required
            disabled={!canCreateLobby}
          />
          <button type="submit" disabled={!canCreateLobby}>
            Create
          </button>
        </form>
      </section>

      <section className="card">
        <div className="section-header">
          <h3>Active lobbies</h3>
          <button type="button" className="button-secondary" onClick={onRefresh} disabled={isLoadingLobbies}>
            {isLoadingLobbies ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <div className="lobby-filters form dashboard-lobby-filters">
          <input
            type="search"
            placeholder="Search location"
            value={filters.search}
            onChange={(event) => onUpdateFilter('search', event.target.value)}
          />
          <select value={filters.sport} onChange={(event) => onUpdateFilter('sport', event.target.value)}>
            <option value="">All sports</option>
            {availableSports.map((sport) => (
              <option key={sport.code} value={sport.displayName}>
                {sport.displayName}
              </option>
            ))}
          </select>
          <select value={filters.sort} onChange={(event) => onUpdateFilter('sort', event.target.value)}>
            <option value="date">Sort: date</option>
            <option value="spots">Sort: open spots</option>
            <option value="recommended">Sort: recommended</option>
          </select>
        </div>

        {activeLobbies.length === 0 && !isLoadingLobbies && (
          <p className="dashboard-panel__empty">No lobbies match your filters.</p>
        )}

        <ul className="lobby-list">
          {activeLobbies.map((lobby) => {
            const isParticipant = user ? lobby.participantIds.includes(user.userId) : false
            const isHost = user && lobby.hostId === user.userId
            const isRecommended =
              lobby.recommended ?? lobbyMatchesPreferences(lobby.sport, user?.preferredSports ?? [])

            return (
              <li key={lobby.id} className={`lobby-item ${isRecommended ? 'recommended' : ''}`}>
                <div>
                  <h4>
                    {lobby.sport} — {lobby.location}
                    {isHost && <span className="badge badge-host">Host</span>}
                    {isRecommended && <span className="badge">Recommended</span>}
                  </h4>
                  <p>Start: {new Date(lobby.dateTime).toLocaleString()}</p>
                  <p>
                    Players: {lobby.participantCount}/{lobby.maxPlayers}
                  </p>
                  <p className="hint">
                    Host: <strong>{lobby.hostUsername ?? '—'}</strong>
                  </p>
                </div>
                <div className="lobby-actions">
                  <button type="button" className="button-secondary" onClick={() => onOpenChat(lobby.id)}>
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => onJoin(lobby.id)}
                    disabled={!user || isParticipant || lobby.availableSpots < 1}
                  >
                    Join
                  </button>
                  <button type="button" onClick={() => onLeave(lobby.id)} disabled={!user || !isParticipant}>
                    Leave
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
