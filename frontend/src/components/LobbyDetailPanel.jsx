import { useEffect, useState } from 'react'
import LobbyCountdown from './LobbyCountdown.jsx'
import {
  closeLobby,
  getLobby,
  joinLobby,
  kickParticipant,
  leaveLobby,
  updateLobby,
} from '../sportlinkApi.js'

import {
  acceptFriendRequest,
  declineFriendRequest,
  getPendingRelationship,
  sendFriendRequest,
  subscribeSocialUpdates,
} from '../utils/friendRequestsStorage.js'
import {
  getLobbyMessages,
  sendLobbyMessage,
  subscribeLobbyChatUpdates,
} from '../utils/lobbyChatStorage.js'
import { rememberKnownUsers } from '../utils/knownUsersStorage.js'
import { recordLobbyJoinedNotification } from '../utils/lobbyNotificationsStorage.js'
import { classifyVenuePricingFromLocation, getVenuePricingLabel } from '../utils/venuePricing.js'

export default function LobbyDetailPanel({
  lobbyId,
  user,
  onClose,
  onChanged,
  fullPage = false,
  onOpenUserProfile,
}) {
  const [lobby, setLobby] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isParticipantsExpanded, setIsParticipantsExpanded] = useState(false)
  const [editForm, setEditForm] = useState({ location: '', dateTime: '' })
  const [chatText, setChatText] = useState('')

  const [, setSocialTick] = useState(0)

  const isHost = user && lobby && lobby.hostId === user.userId
  const isParticipant = user && lobby && lobby.participantIds.includes(user.userId)
  const hasStarted = lobby ? new Date(lobby.dateTime) <= new Date() : false

  useEffect(() => {
    loadLobby()
  }, [lobbyId])

  useEffect(() => {
    return subscribeSocialUpdates(() => setSocialTick((t) => t + 1))
  }, [])

  useEffect(() => {
    return subscribeLobbyChatUpdates(() => setSocialTick((t) => t + 1))
  }, [])

  useEffect(() => {
    setChatText('')
  }, [lobbyId])

  useEffect(() => {
    if (!success) {
      return
    }
    const timeoutId = window.setTimeout(() => setSuccess(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [success])

  async function loadLobby() {
    setIsLoading(true)
    setError('')
    try {
      const data = await getLobby(lobbyId)
      setLobby(data)
      rememberKnownUsers((data.participants ?? []).map((p) => ({ id: p.userId, username: p.username })))
      setEditForm({
        location: data.location,
        dateTime: toDateTimeLocalValue(data.dateTime),
      })
    } catch (loadError) {
      setError(loadError.message)
      setLobby(null)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleJoin() {
    setIsBusy(true)
    setError('')
    try {
      const updated = await joinLobby(lobbyId, user.userId)
      recordLobbyJoinedNotification({ userId: user.userId, lobby: updated })
      setLobby(updated)
      setSuccess('You joined the lobby.')
      onChanged?.()
    } catch (joinError) {
      setError(joinError.message)
    } finally {
      setIsBusy(false)
    }
  }

  async function handleLeave() {
    if (!window.confirm('Are you sure you want to leave this lobby?')) {
      return
    }
    setIsBusy(true)
    setError('')
    try {
      const result = await leaveLobby(lobbyId, user.userId)
      if (result?.deleted) {
        onChanged?.({ closed: true })
        onClose?.()
        return
      }
      setLobby(result)
      setSuccess('You left the lobby.')
      onChanged?.()
    } catch (leaveError) {
      setError(leaveError.message)
    } finally {
      setIsBusy(false)
    }
  }

  async function handleSaveEdit(event) {
    event.preventDefault()
    setIsBusy(true)
    setError('')
    try {
      const updated = await updateLobby(lobbyId, {
        location: editForm.location,
        dateTime: formatForBackendDateTime(editForm.dateTime),
      })
      setLobby(updated)
      setIsEditing(false)
      setSuccess('Lobby updated.')
      onChanged?.()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setIsBusy(false)
    }
  }

  async function handleCloseLobby() {
    if (!window.confirm('Close this lobby for all participants?')) {
      return
    }
    setIsBusy(true)
    setError('')
    try {
      await closeLobby(lobbyId)
      onChanged?.({ closed: true })
      onClose?.()
    } catch (closeError) {
      setError(closeError.message)
    } finally {
      setIsBusy(false)
    }
  }

  async function handleKick(targetUserId, username) {
    if (!window.confirm(`Are you sure you want to remove this person (@${username}) from the lobby?`)) {
      return
    }
    setIsBusy(true)
    setError('')
    try {
      const result = await kickParticipant(lobbyId, targetUserId)
      if (result?.deleted) {
        onChanged?.({ closed: true })
        onClose?.()
        return
      }
      setLobby(result)
      setSuccess(`@${username} was removed from the lobby.`)
      onChanged?.()
    } catch (kickError) {
      setError(kickError.message)
    } finally {
      setIsBusy(false)
    }
  }

  function handleSubmitChat(event) {
    event.preventDefault()
    if (!lobbyId || !user?.userId || !chatText.trim()) {
      return
    }
    sendLobbyMessage({
      lobbyId,
      senderId: user.userId,
      senderUsername: user.username ?? user.name ?? 'Player',
      text: chatText,
    })
    setChatText('')
  }

  function openLocationInMaps() {
    if (!lobby?.location) {
      return
    }
    const mapsUrl = buildGoogleMapsLocationUrl(lobby.location, lobby.locationLat, lobby.locationLon, lobby.sport)
    window.open(
      mapsUrl,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const containerClassName = fullPage ? 'lobby-detail-page' : 'lobby-detail-overlay'
  const panelClassName = fullPage ? 'lobby-detail-panel lobby-detail-panel--page' : 'lobby-detail-panel'
  const containerProps = fullPage ? {} : { onClick: onClose }

  if (isLoading) {
    return (
      <div className={containerClassName} {...containerProps}>
        <div className={panelClassName} onClick={(event) => event.stopPropagation()}>
          <p className="hint">Loading...</p>
        </div>
      </div>
    )
  }

  if (!lobby) {
    return (
      <div className={containerClassName} {...containerProps}>
        <div className={panelClassName} onClick={(event) => event.stopPropagation()}>
          {error && <p className="message error">{error}</p>}
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    )
  }

  const chatMessages = getLobbyMessages(lobbyId)
  const venuePricing = classifyVenuePricingFromLocation(lobby.location)

  return (
    <div className={containerClassName} {...containerProps}>
      <div className={panelClassName} onClick={(event) => event.stopPropagation()}>
        <div className="lobby-detail-header">
          <div className="lobby-detail-title-block">
            <h2>
              <span>
                {lobby.sport} — {lobby.location}
              </span>
              <button
                type="button"
                className="button-secondary lobby-detail-map-link"
                onClick={openLocationInMaps}
                aria-label="Open location in Google Maps"
                title="Open in Google Maps"
              />
            </h2>
            {lobby.recommended && <span className="badge">Recommended for you</span>}
          </div>
          <button type="button" className="button-secondary" onClick={onClose}>
            X
          </button>
        </div>

        {error && <p className="message error">{error}</p>}
        {success && <p className="message success">{success}</p>}

        <div className="lobby-detail-meta">
          <p className="lobby-detail-meta__start">
            <strong>Start:</strong> {formatLobbyDateTime(lobby.dateTime)}
            {!hasStarted && <LobbyCountdown dateTime={lobby.dateTime} className="lobby-detail-countdown" />}
          </p>
          <p>
            <strong>Venue type:</strong> {getVenuePricingLabel(venuePricing)}
          </p>
          <div className="lobby-detail-meta-row">
            <p>
              <strong>Spots:</strong> {lobby.participantCount}/{lobby.maxPlayers} (
              {lobby.availableSpots} open)
            </p>
            {!isParticipant && (
              <button
                type="button"
                className="button-small lobby-detail-inline-join"
                onClick={handleJoin}
                disabled={isBusy || lobby.availableSpots < 1 || hasStarted}
              >
                Join
              </button>
            )}
          </div>
          <p>
            <strong>Host:</strong>{' '}
            <button
              type="button"
              className="username-link-btn"
              onClick={() => onOpenUserProfile?.(lobby.hostId)}
              disabled={!lobby.hostId}
            >
              {lobby.hostUsername}
            </button>
            {isHost && <span className="badge badge-host"> You </span>}
          </p>
          {hasStarted && <p className="message error">This lobby has already started.</p>}
        </div>

        <section className="lobby-participants-section">
          <button
            type="button"
            className="lobby-participants-toggle"
            onClick={() => setIsParticipantsExpanded((current) => !current)}
            aria-expanded={isParticipantsExpanded}
          >
            <span className="lobby-participants-toggle__label">
              <h3>Participants ({lobby.participants?.length ?? 0})</h3>
              <span className={`dashboard-social__section-arrow ${isParticipantsExpanded ? 'is-open' : ''}`}>▾</span>
            </span>
          </button>
          {isParticipantsExpanded && (
            <ul className="lobby-participants-list">
              {getSortedParticipants(lobby.participants ?? [], user?.userId).map((participant) => {
                const youId = user?.userId
                const isYou = Boolean(youId && participant.userId === youId)
                const canKick = Boolean(isHost && !participant.host && !hasStarted)

                const relation = user
                  ? getPendingRelationship({ currentUserId: user.userId, otherUserId: participant.userId })
                  : { isFriend: false, incomingPending: false, outgoingPending: false }

                const canShowFriendActions = Boolean(user && participant.userId !== user.userId)

                return (
                  <li key={participant.userId} className="lobby-participant-row">
                    <div className="lobby-participant-card">
                      <div>
                        <button
                          type="button"
                          className="username-link-btn username-link-btn--strong"
                          onClick={() => onOpenUserProfile?.(participant.userId)}
                          disabled={!participant.userId}
                        >
                          @{participant.username}
                        </button>
                        {isYou && <span className="badge badge-you">You</span>}
                        {!isYou && participant.host && <span className="badge badge-host">Host</span>}
                        {canShowFriendActions && relation.isFriend && <span className="badge">Friend</span>}
                      </div>

                      <div className="lobby-participant-actions">
                        {canShowFriendActions && relation.incomingPending && (
                          <div className="friend-request-accept">
                            <button
                              type="button"
                              className="button-secondary button-small"
                              disabled={isBusy}
                              onClick={() =>
                                acceptFriendRequest({ senderId: participant.userId, receiverId: user.userId })
                              }
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              className="button-danger button-small"
                              disabled={isBusy}
                              onClick={() =>
                                declineFriendRequest({ senderId: participant.userId, receiverId: user.userId })
                              }
                            >
                              Decline
                            </button>
                          </div>
                        )}

                        {canShowFriendActions && relation.outgoingPending && (
                          <span className="badge badge-muted">Requested</span>
                        )}

                        {canShowFriendActions &&
                          !relation.isFriend &&
                          !relation.incomingPending &&
                          !relation.outgoingPending && (
                            <button
                              type="button"
                              className="friend-request-btn"
                              disabled={isBusy}
                              aria-label={`Send friend request to ${participant.username}`}
                              onClick={() => {
                                sendFriendRequest({
                                  senderId: user.userId,
                                  senderUsername: user.username,
                                  receiverId: participant.userId,
                                  receiverUsername: participant.username,
                                })
                              }}
                            >
                              <EnvelopeIcon />
                            </button>
                          )}
                      </div>
                    </div>
                    {canKick && (
                      <button
                        type="button"
                        className="button-danger button-small lobby-kick-btn"
                        disabled={isBusy}
                        onClick={() => handleKick(participant.userId, participant.username)}
                      >
                        Kick
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {isParticipant && (
          <section className="dashboard-social__chat">
            <p className="dashboard-social__chat-title">Lobby chat</p>
            <div className="dashboard-social__chat-messages">
              {chatMessages.length === 0 ? (
                <p className="dashboard-social__empty">No messages yet. Start the conversation.</p>
              ) : (
                chatMessages.map((message) => (
                  <div
                    key={message.id}
                    className={`dashboard-social__chat-message ${message.senderId === user?.userId ? 'is-own' : ''}`}
                  >
                    <button
                      type="button"
                      className="username-link-btn dashboard-social__chat-author-link"
                      onClick={() => onOpenUserProfile?.(message.senderId)}
                      disabled={!message.senderId}
                    >
                      {message.senderUsername}
                    </button>
                    <p className="dashboard-social__chat-text">{message.text}</p>
                  </div>
                ))
              )}
            </div>
            <form className="dashboard-social__chat-form" onSubmit={handleSubmitChat}>
              <input
                type="text"
                value={chatText}
                onChange={(event) => setChatText(event.target.value)}
                placeholder="Write a message..."
                maxLength={250}
              />
              <button type="submit" className="button-small">
                Send
              </button>
            </form>
          </section>
        )}

        {isHost && !hasStarted && (
          <section className="lobby-host-actions">
            <h3>Host actions</h3>
            {!isEditing ? (
              <div className="lobby-host-buttons">
                <button
                  type="button"
                  className="button-small lobby-detail-btn"
                  onClick={() => setIsEditing(true)}
                  disabled={isBusy}
                >
                  Edit lobby
                </button>
                <button
                  type="button"
                  className="button-danger button-small lobby-detail-btn"
                  onClick={handleCloseLobby}
                  disabled={isBusy}
                >
                  Close lobby
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveEdit} className="form">
                <input
                  type="text"
                  value={editForm.location}
                  onChange={(event) => setEditForm((c) => ({ ...c, location: event.target.value }))}
                  placeholder="Location"
                  required
                />
                <input
                  type="datetime-local"
                  value={editForm.dateTime}
                  onChange={(event) => setEditForm((c) => ({ ...c, dateTime: event.target.value }))}
                  required
                />
                <div className="lobby-host-buttons">
                  <button type="submit" className="button-small lobby-detail-btn" disabled={isBusy}>
                    Save
                  </button>
                  <button
                    type="button"
                    className="button-secondary button-small lobby-detail-btn"
                    onClick={() => setIsEditing(false)}
                    disabled={isBusy}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        <div className="lobby-detail-actions">
          <button
            type="button"
            className="button-small lobby-detail-btn lobby-detail-btn--leave"
            onClick={handleLeave}
            disabled={isBusy || !isParticipant}
          >
            Leave
          </button>
        </div>
      </div>
    </div>
  )
}

function toDateTimeLocalValue(isoValue) {
  const date = new Date(isoValue)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatForBackendDateTime(dateTimeValue) {
  if (!dateTimeValue) {
    return ''
  }
  return dateTimeValue.length === 16 ? `${dateTimeValue}:00` : dateTimeValue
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

function getSortedParticipants(participants, currentUserId) {
  if (!Array.isArray(participants) || participants.length === 0 || !currentUserId) {
    return participants
  }

  const you = participants.filter((p) => p.userId === currentUserId)
  const host = participants.filter((p) => p.host && p.userId !== currentUserId)
  const others = participants
    .filter((p) => p.userId !== currentUserId && !p.host)
    .sort((a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime())

  return [...you, ...host, ...others]
}

function buildGoogleMapsLocationUrl(location, lat, lon, sport) {
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`
  }
  const query = `${location || ''} ${sport || ''}`.trim()
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

function EnvelopeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7.5V17a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M4.5 8l7 5 7-5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
