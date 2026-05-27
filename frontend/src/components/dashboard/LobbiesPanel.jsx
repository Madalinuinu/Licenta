import { useEffect, useMemo, useState } from 'react'
import { lobbyMatchesPreferences } from '../../utils/sportLabels.js'
import LocationMapPicker from './LocationMapPicker.jsx'

export default function LobbiesPanel({
  user,
  canCreateLobby,
  availableSports,
  createLobbyForm,
  onUpdateForm,
  onCreateLobby,
  isCreateLobbyOpen,
  onToggleCreateLobby,
  onCloseCreateLobby,
  filters,
  onUpdateFilter,
  activeLobbies,
  isLoadingLobbies,
  onRefresh,
  onJoin,
  onLeave,
  onOpenChat,
}) {
  const [datePart, setDatePart] = useState(createLobbyForm.dateTime?.slice(0, 10) ?? '')
  const [timePart, setTimePart] = useState(createLobbyForm.dateTime?.slice(11, 16) ?? '')
  const [isMapVisible, setIsMapVisible] = useState(false)
  const todayDateValue = useMemo(() => formatDateValue(new Date()), [])
  const dateOptions = useMemo(() => buildDateOptions(7), [])
  const timeOptions = useMemo(() => buildTimeOptions('07:00', '23:00', 30), [])
  const filteredTimeOptions = useMemo(() => {
    if (!datePart) {
      return []
    }

    if (datePart !== todayDateValue) {
      return timeOptions
    }

    const now = new Date()
    const rounded = new Date(now)
    rounded.setSeconds(0, 0)
    const minutes = rounded.getMinutes()
    const remainder = minutes % 30
    if (remainder !== 0) {
      rounded.setMinutes(minutes + (30 - remainder))
    }
    const currentTime = `${String(rounded.getHours()).padStart(2, '0')}:${String(
      rounded.getMinutes(),
    ).padStart(2, '0')}`

    return timeOptions.filter((time) => time >= currentTime)
  }, [datePart, timeOptions, todayDateValue])

  useEffect(() => {
    setDatePart(createLobbyForm.dateTime?.slice(0, 10) ?? '')
    setTimePart(createLobbyForm.dateTime?.slice(11, 16) ?? '')
  }, [createLobbyForm.dateTime])

  useEffect(() => {
    if (!timePart) {
      return
    }
    if (filteredTimeOptions.includes(timePart)) {
      return
    }
    setTimePart('')
    onUpdateForm('dateTime', '')
  }, [filteredTimeOptions, timePart, onUpdateForm])

  function handleDateChange(nextDate) {
    setDatePart(nextDate)
    if (!nextDate) {
      setTimePart('')
      onUpdateForm('dateTime', '')
      return
    }
    if (timePart) {
      onUpdateForm('dateTime', `${nextDate}T${timePart}`)
      return
    }
    onUpdateForm('dateTime', '')
  }

  function handleTimeChange(nextTime) {
    setTimePart(nextTime)
    if (!nextTime || !datePart) {
      onUpdateForm('dateTime', '')
      return
    }
    onUpdateForm('dateTime', `${datePart}T${nextTime}`)
  }

  function toggleMapPreview() {
    setIsMapVisible((value) => !value)
  }

  return (
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Lobbies</h2>
        <p className="dashboard-panel__subtitle">Discover sports sessions and join or host a game.</p>
        <button type="button" className="dashboard-create-toggle" onClick={onToggleCreateLobby}>
          New lobby
        </button>
      </header>

      {isCreateLobbyOpen && (
        <div className="dashboard-create-modal" role="dialog" aria-modal="true" aria-label="Create lobby">
          <div className="dashboard-create-modal__backdrop" onClick={onCloseCreateLobby} />
          <section className="card dashboard-create-card dashboard-create-modal__content">
            <div className="dashboard-create-card__header">
              <h3>New lobby</h3>
              <button
                type="button"
                className="dashboard-create-modal__close"
                onClick={onCloseCreateLobby}
                aria-label="Close create lobby form"
              >
                ×
              </button>
            </div>
            <p>Set sport, location and time to start a new game session.</p>
            <form onSubmit={onCreateLobby} className="dashboard-lobby-form dashboard-lobby-form--modal">
              <label className="dashboard-lobby-field">
                <span>Sport</span>
                <select
                  value={createLobbyForm.sport}
                  onChange={(event) => onUpdateForm('sport', event.target.value)}
                  required
                  disabled={!canCreateLobby}
                >
                  <option value="">Choose sport</option>
                  {availableSports.map((sport) => (
                    <option key={sport.code} value={sport.displayName}>
                      {sport.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="dashboard-lobby-field">
                <span>Location</span>
                <div className={`dashboard-location-field ${isMapVisible ? 'is-map-open' : ''}`}>
                  <input
                    type="text"
                    className="dashboard-location-input"
                    placeholder="Type location"
                    value={createLobbyForm.location}
                    onChange={(event) => onUpdateForm('location', event.target.value)}
                    required
                    disabled={!canCreateLobby}
                  />
                  <button
                    type="button"
                    className={`dashboard-location-icon-btn ${isMapVisible ? 'is-active' : ''}`}
                    onClick={toggleMapPreview}
                    disabled={!canCreateLobby}
                    aria-label="Toggle mini map preview"
                    aria-pressed={isMapVisible}
                    title="Open map"
                  />
                </div>
                {isMapVisible && (
                  <LocationMapPicker
                    sport={createLobbyForm.sport}
                    locationQuery={createLobbyForm.location}
                    onMarkerSelect={(selectedLocation) => onUpdateForm('location', selectedLocation)}
                  />
                )}
              </label>
              <div className="dashboard-lobby-field dashboard-lobby-field--datetime">
                <div className="dashboard-datetime-picker">
                  <label className="dashboard-datetime-control">
                    <span>Day</span>
                    <select
                      value={datePart}
                      onChange={(event) => handleDateChange(event.target.value)}
                      required
                      disabled={!canCreateLobby}
                    >
                      {dateOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="dashboard-datetime-control">
                    <span>Time</span>
                    <select
                      value={timePart}
                      onChange={(event) => handleTimeChange(event.target.value)}
                      required
                      disabled={!canCreateLobby || !datePart}
                    >
                      {filteredTimeOptions.length === 0 && (
                        <option value="" disabled>
                          No times left today
                        </option>
                      )}
                      {filteredTimeOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <div className="dashboard-lobby-bottom-row">
                <label className="dashboard-lobby-field dashboard-maxplayers-field">
                  <span>Max players</span>
                  <input
                    type="number"
                    className="dashboard-maxplayers-input"
                    min="1"
                    placeholder="10"
                    value={createLobbyForm.maxPlayers}
                    onChange={(event) => onUpdateForm('maxPlayers', event.target.value)}
                    required
                    disabled={!canCreateLobby}
                  />
                </label>
                <div className="dashboard-lobby-form__actions">
                  <button type="submit" disabled={!canCreateLobby}>
                    Create lobby
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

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

function buildDateOptions(numberOfDays) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return Array.from({ length: numberOfDays }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() + index)
    return {
      value: formatDateValue(date),
      label:
        index === 0
          ? 'Today'
          : date.toLocaleDateString([], { weekday: 'short', day: '2-digit', month: 'short' }),
    }
  })
}

function buildTimeOptions(start, end, minutesStep) {
  const [startHour, startMinute] = start.split(':').map(Number)
  const [endHour, endMinute] = end.split(':').map(Number)
  const result = []
  let currentMinutes = startHour * 60 + startMinute
  const endMinutes = endHour * 60 + endMinute

  while (currentMinutes <= endMinutes) {
    const hours = String(Math.floor(currentMinutes / 60)).padStart(2, '0')
    const minutes = String(currentMinutes % 60).padStart(2, '0')
    result.push(`${hours}:${minutes}`)
    currentMinutes += minutesStep
  }

  return result
}

function formatDateValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
