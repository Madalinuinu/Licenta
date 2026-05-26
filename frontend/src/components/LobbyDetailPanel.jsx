import { useEffect, useState } from 'react'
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
import { rememberKnownUsers } from '../utils/knownUsersStorage.js'

export default function LobbyDetailPanel({ lobbyId, user, onClose, onChanged }) {
  const [lobby, setLobby] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState({ location: '', dateTime: '' })

  // Re-render when local friend-request state changes.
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
      setLobby(updated)
      setSuccess('Ai intrat in lobby.')
      onChanged?.()
    } catch (joinError) {
      setError(joinError.message)
    } finally {
      setIsBusy(false)
    }
  }

  async function handleLeave() {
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
      setSuccess('Ai iesit din lobby.')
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
      setSuccess('Lobby actualizat.')
      onChanged?.()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setIsBusy(false)
    }
  }

  async function handleCloseLobby() {
    if (!window.confirm('Inchizi lobby-ul pentru toti participantii?')) {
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
    if (!window.confirm(`Scoate pe @${username} din lobby?`)) {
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
      setSuccess(`@${username} a fost scos din lobby.`)
      onChanged?.()
    } catch (kickError) {
      setError(kickError.message)
    } finally {
      setIsBusy(false)
    }
  }

  if (isLoading) {
    return (
      <div className="lobby-detail-overlay" onClick={onClose}>
        <div className="lobby-detail-panel" onClick={(event) => event.stopPropagation()}>
          <p className="hint">Se incarca...</p>
        </div>
      </div>
    )
  }

  if (!lobby) {
    return (
      <div className="lobby-detail-overlay" onClick={onClose}>
        <div className="lobby-detail-panel" onClick={(event) => event.stopPropagation()}>
          {error && <p className="message error">{error}</p>}
          <button type="button" onClick={onClose}>
            Inchide
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="lobby-detail-overlay" onClick={onClose}>
      <div className="lobby-detail-panel" onClick={(event) => event.stopPropagation()}>
        <div className="lobby-detail-header">
          <h2>
            {lobby.sport} — {lobby.location}
          </h2>
          <button type="button" className="button-secondary" onClick={onClose}>
            X
          </button>
        </div>

        {error && <p className="message error">{error}</p>}
        {success && <p className="message success">{success}</p>}

        <div className="lobby-detail-meta">
          <p>
            <strong>Sport:</strong> {lobby.sport}
          </p>
          <p>
            <strong>Locatie:</strong> {lobby.location}
          </p>
          <p>
            <strong>Start:</strong> {new Date(lobby.dateTime).toLocaleString('ro-RO')}
          </p>
          <p>
            <strong>Locuri:</strong> {lobby.participantCount}/{lobby.maxPlayers} (
            {lobby.availableSpots} libere)
          </p>
          <p>
            <strong>Host:</strong> {lobby.hostUsername}
            {isHost && <span className="badge badge-host"> Tu </span>}
          </p>
          {lobby.recommended && <span className="badge">Recomandat pentru tine</span>}
          {hasStarted && <p className="message error">Lobby-ul a inceput deja.</p>}
        </div>

        <section className="lobby-participants-section">
          <h3>Participanti ({lobby.participants?.length ?? 0})</h3>
          <ul className="lobby-participants-list">
            {getSortedParticipants(lobby.participants ?? [], user?.userId).map((participant) => {
              const youId = user?.userId
              const isYou = Boolean(youId && participant.userId === youId)

              const relation = user
                ? getPendingRelationship({ currentUserId: user.userId, otherUserId: participant.userId })
                : { isFriend: false, incomingPending: false, outgoingPending: false }

              const canShowFriendActions = Boolean(user && participant.userId !== user.userId)

              return (
                <li key={participant.userId} className="lobby-participant-row">
                  <div>
                    <strong>@{participant.username}</strong>
                    {isYou && <span className="badge badge-you">You</span>}
                    {!isYou && participant.host && <span className="badge badge-host">Host</span>}
                    <p className="hint">
                      Intrat: {new Date(participant.joinedAt).toLocaleString('ro-RO')}
                    </p>
                  </div>

                  <div className="lobby-participant-actions">
                    {isHost && !participant.host && !hasStarted && (
                      <button
                        type="button"
                        className="button-danger button-small"
                        disabled={isBusy}
                        onClick={() => handleKick(participant.userId, participant.username)}
                      >
                        Kick
                      </button>
                    )}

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

                    {canShowFriendActions && relation.isFriend && <span className="badge">Friend</span>}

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
                </li>
              )
            })}
          </ul>
        </section>

        {isHost && !hasStarted && (
          <section className="lobby-host-actions">
            <h3>Actiuni host</h3>
            {!isEditing ? (
              <div className="lobby-host-buttons">
                <button type="button" onClick={() => setIsEditing(true)} disabled={isBusy}>
                  Editeaza lobby
                </button>
                <button type="button" className="button-danger" onClick={handleCloseLobby} disabled={isBusy}>
                  Inchide lobby
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveEdit} className="form">
                <input
                  type="text"
                  value={editForm.location}
                  onChange={(event) => setEditForm((c) => ({ ...c, location: event.target.value }))}
                  placeholder="Locatie"
                  required
                />
                <input
                  type="datetime-local"
                  value={editForm.dateTime}
                  onChange={(event) => setEditForm((c) => ({ ...c, dateTime: event.target.value }))}
                  required
                />
                <div className="lobby-host-buttons">
                  <button type="submit" disabled={isBusy}>
                    Salveaza
                  </button>
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() => setIsEditing(false)}
                    disabled={isBusy}
                  >
                    Anuleaza
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        <div className="lobby-detail-actions">
          {!isParticipant && (
            <button
              type="button"
              onClick={handleJoin}
              disabled={isBusy || lobby.availableSpots < 1 || hasStarted}
            >
              Join
            </button>
          )}
          {isParticipant && (
            <button type="button" onClick={handleLeave} disabled={isBusy}>
              Leave
            </button>
          )}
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

function getSortedParticipants(participants, currentUserId) {
  if (!Array.isArray(participants) || participants.length === 0 || !currentUserId) {
    return participants
  }

  const you = participants.filter((p) => p.userId === currentUserId)
  const host = participants.filter((p) => p.host && p.userId !== currentUserId)
  const others = participants
    .filter((p) => p.userId !== currentUserId && !p.host)
    .sort((a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime())

  // Requirement: you first, then host, then other participants.
  return [...you, ...host, ...others]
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
