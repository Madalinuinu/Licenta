import { useEffect, useMemo, useState } from 'react'
import { lobbyMatchesPreferences } from '../../utils/sportLabels.js'
import { classifyVenuePricingFromLocation, getVenuePricingLabel, VENUE_PRICING } from '../../utils/venuePricing.js'
import LocationMapPicker, { CURATED_BRASOV_VENUES } from './LocationMapPicker.jsx'

export default function LobbiesPanel({
  user,
  canCreateLobby,
  userCommunities = [],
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
  onOpenUserProfile,
}) {
  const normalizedSports = useMemo(() => normalizeSportsToEnglish(availableSports), [availableSports])
  const dateOptions = useMemo(() => buildDateOptions(7), [])
  const defaultDateValue = dateOptions[0]?.value ?? ''
  const [datePart, setDatePart] = useState(createLobbyForm.dateTime?.slice(0, 10) || defaultDateValue)
  const [timePart, setTimePart] = useState(createLobbyForm.dateTime?.slice(11, 16) ?? '')
  const [isMapVisible, setIsMapVisible] = useState(false)
  const todayDateValue = useMemo(() => formatDateValue(new Date()), [])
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

  const locationSuggestions = useMemo(() => {
    const selectedSportKey = toSportKey(filters.sport)
    const values = new Set()

    for (const [sportKey, locations] of Object.entries(CURATED_BRASOV_VENUES)) {
      if (selectedSportKey && sportKey !== selectedSportKey) {
        continue
      }
      for (const item of locations ?? []) {
        if (item?.label) {
          values.add(item.label)
        }
      }
    }

    for (const lobby of activeLobbies ?? []) {
      if (!lobby?.location) continue
      if (selectedSportKey) {
        const lobbySportKey = toSportKey(lobby.sport)
        if (lobbySportKey !== selectedSportKey) {
          continue
        }
      }
      values.add(lobby.location)
    }

    return Array.from(values).sort((a, b) => a.localeCompare(b))
  }, [activeLobbies, filters.sport])

  const locationAutocompleteOptions = useMemo(() => {
    const term = filters.search.trim().toLowerCase()
    return locationSuggestions
      .filter((location) => (term ? location.toLowerCase().includes(term) : true))
      .slice(0, 25)
  }, [locationSuggestions, filters.search])

  const visibleLobbies = useMemo(() => {
    const currentUserId = user?.userId
    const myCommunityIds = new Set((userCommunities || []).map((community) => String(community.id)))
    return (activeLobbies ?? []).filter((lobby) => {
      const isCommunityOnlyLobby = lobby?.visibilityScope === 'community'
      if (isCommunityOnlyLobby) {
        if (!lobby?.communityId) {
          return false
        }
        if (!myCommunityIds.has(String(lobby.communityId))) {
          return false
        }
      }
      const hasFreeSpots = (lobby?.availableSpots ?? 0) > 0
      if (hasFreeSpots) {
        return true
      }
      if (!currentUserId) {
        return false
      }
      const isHost = lobby?.hostId === currentUserId
      const isParticipant = Array.isArray(lobby?.participantIds) && lobby.participantIds.includes(currentUserId)
      return isHost || isParticipant
    })
  }, [activeLobbies, user?.userId, userCommunities])

  useEffect(() => {
    const nextDate = createLobbyForm.dateTime?.slice(0, 10)
    const nextTime = createLobbyForm.dateTime?.slice(11, 16)
    setDatePart(nextDate || defaultDateValue)
    setTimePart(nextTime ?? '')
  }, [createLobbyForm.dateTime, defaultDateValue])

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

  function closeMapPreview() {
    setIsMapVisible(false)
  }

  function handleSportChange(nextSport) {
    const previousSport = (createLobbyForm.sport ?? '').trim().toLowerCase()
    const normalizedNextSport = (nextSport ?? '').trim().toLowerCase()
    const sportChanged = previousSport !== normalizedNextSport

    onUpdateForm('sport', nextSport)
    if (sportChanged) {
      onUpdateForm('location', '')
      onUpdateForm('locationLat', null)
      onUpdateForm('locationLon', null)
      onUpdateForm('locationPricing', '')
      closeMapPreview()
    }
  }

  function handleSportFilterChange(nextSport) {
    onUpdateFilter('sport', nextSport)
    onUpdateFilter('search', '')
  }

  return (
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Lobbies</h2>
        <p className="dashboard-panel__subtitle">Join a lobby or host one.</p>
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
            <form onSubmit={onCreateLobby} className="dashboard-lobby-form dashboard-lobby-form--modal">
              <label className="dashboard-lobby-field">
                <span>Sport</span>
                <select
                  value={normalizeSportLabelToEnglish(createLobbyForm.sport)}
                  onChange={(event) => handleSportChange(event.target.value)}
                  required
                  disabled={!canCreateLobby}
                >
                  <option value="" disabled hidden>
                    Choose sport
                  </option>
                  {normalizedSports.map((sport) => (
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
                    placeholder={createLobbyForm.sport ? 'Type location' : 'Choose sport first'}
                    value={createLobbyForm.location}
                    onChange={(event) => {
                      onUpdateForm('location', event.target.value)
                      onUpdateForm('locationLat', null)
                      onUpdateForm('locationLon', null)
                      onUpdateForm('locationPricing', '')
                    }}
                    required
                    disabled={!canCreateLobby || !createLobbyForm.sport}
                  />
                  <button
                    type="button"
                    className={`dashboard-location-icon-btn ${isMapVisible ? 'is-active' : ''}`}
                    onClick={toggleMapPreview}
                    disabled={!canCreateLobby || !createLobbyForm.sport}
                    aria-label="Open location map"
                    aria-pressed={isMapVisible}
                    title="Open map"
                  />
                </div>
                {createLobbyForm.location && (
                  <small className="dashboard-location-pricing-hint">
                    Location type:{' '}
                    {getVenuePricingLabel(
                      createLobbyForm.locationPricing || classifyVenuePricingFromLocation(createLobbyForm.location),
                    )}
                  </small>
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
                {userCommunities.length > 0 && (
                  <div className="dashboard-lobby-field dashboard-lobby-field--scope">
                    <span>Visibility</span>
                    <select
                      value={createLobbyForm.visibilityScope || 'for-all'}
                      onChange={(event) => {
                        const nextScope = event.target.value
                        onUpdateForm('visibilityScope', nextScope)
                        if (nextScope === 'community') {
                          const defaultCommunity = userCommunities[0] || null
                          onUpdateForm('communityId', defaultCommunity?.id || '')
                          onUpdateForm('communityName', defaultCommunity?.name || '')
                        } else {
                          onUpdateForm('communityId', '')
                          onUpdateForm('communityName', '')
                        }
                      }}
                      disabled={!canCreateLobby}
                    >
                      <option value="for-all">Public</option>
                      <option value="community">Community</option>
                    </select>
                    {(createLobbyForm.visibilityScope || 'for-all') === 'community' && (
                      <select
                        value={createLobbyForm.communityId || userCommunities[0]?.id || ''}
                        onChange={(event) => {
                          const selectedId = event.target.value
                          const selectedCommunity = (userCommunities || []).find(
                            (community) => String(community.id) === String(selectedId),
                          )
                          onUpdateForm('communityId', selectedId)
                          onUpdateForm('communityName', selectedCommunity?.name || '')
                        }}
                        disabled={!canCreateLobby}
                        required
                      >
                        {userCommunities.map((community) => (
                          <option key={community.id} value={community.id}>
                            {community.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
                <div className="dashboard-lobby-form__actions">
                  <button type="submit" disabled={!canCreateLobby}>
                    Create lobby
                  </button>
                </div>
              </div>
            </form>

            {isMapVisible && (
              <div
                className="dashboard-location-map-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Choose location from map"
              >
                <div className="dashboard-location-map-modal__backdrop" onClick={closeMapPreview} />
                <div className="dashboard-location-map-modal__panel">
                  <div className="dashboard-location-map-modal__header">
                    <h4>Choose location</h4>
                    <button
                      type="button"
                      className="dashboard-location-map-modal__close"
                      onClick={closeMapPreview}
                      aria-label="Close location map"
                    >
                      ×
                    </button>
                  </div>
                  <LocationMapPicker
                    sport={createLobbyForm.sport}
                    locationQuery={createLobbyForm.location}
                    hideMeta
                    onMarkerSelect={(selectedMarker) => {
                      onUpdateForm('location', selectedMarker.label)
                      onUpdateForm('locationLat', selectedMarker.lat ?? null)
                      onUpdateForm('locationLon', selectedMarker.lon ?? null)
                      onUpdateForm('locationPricing', selectedMarker.venuePricing ?? '')
                      closeMapPreview()
                    }}
                  />
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <section className="card">
        <div className="section-header">
          <h3>Active lobbies</h3>
          <button
            type="button"
            className={`dashboard-refresh-icon-btn ${isLoadingLobbies ? 'is-loading' : ''}`}
            onClick={onRefresh}
            disabled={isLoadingLobbies}
            aria-label={isLoadingLobbies ? 'Refreshing lobbies' : 'Refresh lobbies'}
            title={isLoadingLobbies ? 'Refreshing...' : 'Refresh'}
          />
        </div>

        <div className="lobby-filters form dashboard-lobby-filters">
          <select
            className="dashboard-lobby-filters__select"
            value={normalizeSportLabelToEnglish(filters.sport)}
            onChange={(event) => handleSportFilterChange(event.target.value)}
          >
            <option value="">All sports</option>
            {normalizedSports.map((sport) => (
              <option key={sport.code} value={sport.displayName}>
                {sport.displayName}
              </option>
            ))}
          </select>
          <input
            type="search"
            list="dashboard-location-suggestions"
            placeholder={filters.sport ? 'Search location' : 'Select sport first'}
            value={filters.search}
            onChange={(event) => onUpdateFilter('search', event.target.value)}
            disabled={!filters.sport}
          />
          <datalist id="dashboard-location-suggestions">
            {locationAutocompleteOptions.map((locationName) => (
              <option key={locationName} value={locationName} />
            ))}
          </datalist>
          <select
            className="dashboard-lobby-filters__select"
            value={filters.sort}
            onChange={(event) => onUpdateFilter('sort', event.target.value)}
          >
            <option value="date">Sort: date</option>
            <option value="spots">Sort: open spots</option>
            <option value="recommended">Sort: recommended</option>
          </select>
        </div>

        {visibleLobbies.length === 0 && !isLoadingLobbies && (
          <p className="dashboard-panel__empty">No lobbies match your filters.</p>
        )}

        <ul className="lobby-list">
          {visibleLobbies.map((lobby) => {
            const isParticipant = user ? lobby.participantIds.includes(user.userId) : false
            const isHost = user && lobby.hostId === user.userId
            const isRecommended =
              lobby.recommended ?? lobbyMatchesPreferences(lobby.sport, user?.preferredSports ?? [])
            const venuePricing = classifyVenuePricingFromLocation(lobby.location)
            const mapsUrl = buildGoogleMapsLocationUrl(lobby.location, lobby.locationLat, lobby.locationLon, lobby.sport)
            const isCommunityLobby =
              String(lobby.visibilityScope || '')
                .trim()
                .toLowerCase() === 'community' || Boolean(lobby.communityId) || Boolean(lobby.communityName)

            return (
              <li key={lobby.id} className={`lobby-item ${isRecommended ? 'recommended' : ''}`}>
                <div className="lobby-item__content">
                  <h4 className="lobby-item__title">
                    {lobby.sport} —{' '}
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="lobby-location-link"
                      aria-label={`Open ${lobby.location} in Google Maps`}
                      title="Open in Google Maps"
                    >
                      {lobby.location}
                    </a>
                  </h4>
                  <div className="lobby-item__badges">
                    <span className={`badge ${venuePricing === VENUE_PRICING.PAID ? 'badge-paid' : 'badge-free'}`}>
                      {getVenuePricingLabel(venuePricing)}
                    </span>
                    {isCommunityLobby && <span className="badge badge-muted">Community</span>}
                    {isHost && <span className="badge badge-host">Host</span>}
                    {isRecommended && <span className="badge">Recommended</span>}
                  </div>
                  <p>Start: {formatLobbyDateTime(lobby.dateTime)}</p>
                  <p>
                    Players: {lobby.participantCount}/{lobby.maxPlayers}
                  </p>
                  <p className="hint">
                    Host:{' '}
                    <button
                      type="button"
                      className="username-link-btn"
                      onClick={() => onOpenUserProfile?.(lobby.hostId)}
                      disabled={!lobby.hostId}
                    >
                      {lobby.hostUsername ?? '—'}
                    </button>
                  </p>
                </div>
                <div className="lobby-actions">
                  <button type="button" className="button-secondary" onClick={() => onOpenChat(lobby.id)}>
                    Open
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

function normalizeSportsToEnglish(sports) {
  const uniqueByLabel = new Map()
  for (const sport of sports ?? []) {
    const englishLabel = normalizeSportLabelToEnglish(sport?.displayName)
    if (!englishLabel) {
      continue
    }
    const key = englishLabel.toLowerCase()
    if (!uniqueByLabel.has(key)) {
      uniqueByLabel.set(key, {
        code: sport?.code ?? key,
        displayName: englishLabel,
      })
    }
  }
  return Array.from(uniqueByLabel.values()).sort((a, b) => a.displayName.localeCompare(b.displayName))
}

function normalizeSportLabelToEnglish(label) {
  const value = (label ?? '').trim().toLowerCase()
  if (!value) {
    return ''
  }

  const map = {
    fotbal: 'Football',
    football: 'Football',
    baschet: 'Basketball',
    basketball: 'Basketball',
    volei: 'Volleyball',
    volleyball: 'Volleyball',
    tenis: 'Tennis',
    tennis: 'Tennis',
    handbal: 'Handball',
    handball: 'Handball',
    rugby: 'Rugby',
    badminton: 'Badminton',
    squash: 'Squash',
    alergare: 'Running',
    running: 'Running',
    inot: 'Swimming',
    înot: 'Swimming',
    swimming: 'Swimming',
    workout: 'Workout',
    gym: 'Gym',
    climbing: 'Climbing',
    catarare: 'Climbing',
    cățărare: 'Climbing',
    escalada: 'Climbing',
    escaladă: 'Climbing',
  }

  return map[value] ?? label
}

function toSportKey(label) {
  const normalized = normalizeSportLabelToEnglish(label).trim().toLowerCase()
  const keyMap = {
    football: 'football',
    basketball: 'basketball',
    volleyball: 'volleyball',
    tennis: 'tennis',
    running: 'running',
    swimming: 'swimming',
    workout: 'workout',
    gym: 'gym',
    climbing: 'climbing',
  }
  return keyMap[normalized] ?? ''
}

function buildGoogleMapsLocationUrl(location, lat, lon, sport) {
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`
  }
  const query = `${location || ''} ${sport || ''}`.trim()
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

function formatLobbyDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
