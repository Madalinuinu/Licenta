import { useEffect, useMemo, useState } from 'react'
import { getUserProfile } from '../sportlinkApi.js'
import { isSessionExpiredError } from '../utils/tokenUtils.js'
import { listKnownUsers } from '../utils/knownUsersStorage.js'
import {
  acceptFriendRequest,
  declineFriendRequest,
  getPendingRelationship,
  sendFriendRequest,
} from '../utils/friendRequestsStorage.js'
import { hasPendingLobbyInvite, sendLobbyInvite } from '../utils/lobbyInvitesStorage.js'

export default function UserQuickProfileModal({
  user,
  targetUserId,
  activeLobbies,
  onClose,
  onOpenOwnProfile,
  onMessage,
}) {
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [selectedLobbyId, setSelectedLobbyId] = useState('')

  useEffect(() => {
    if (!targetUserId) {
      return
    }
    setError('')
    setStatus('')
    getUserProfile(targetUserId)
      .then((response) => {
        setProfile(response)
      })
      .catch((loadError) => {
        if (isSessionExpiredError(loadError?.message)) {
          return
        }
        const knownUser = listKnownUsers().find((candidate) => candidate.id === targetUserId)
        if (knownUser) {
          setProfile((current) => ({
            userId: targetUserId,
            username: current?.username ?? knownUser.username,
            email: null,
            bio: current?.bio ?? '',
          }))
          return
        }
        setError(loadError?.message ?? 'Could not load player profile.')
      })
  }, [targetUserId])

  const relation = useMemo(
    () =>
      getPendingRelationship({
        currentUserId: user?.userId,
        otherUserId: targetUserId,
      }),
    [user?.userId, targetUserId, status],
  )

  const invitableLobbies = useMemo(() => {
    if (!user?.userId || !targetUserId) {
      return []
    }

    const currentUserId = String(user.userId)
    const targetId = String(targetUserId)

    return (activeLobbies ?? []).filter((lobby) => {
      if (!Array.isArray(lobby.participantIds)) {
        return false
      }
      const participantIdSet = new Set(lobby.participantIds.map((id) => String(id)))
      if (!participantIdSet.has(currentUserId)) {
        return false
      }
      if (participantIdSet.has(targetId)) {
        return false
      }
      return lobby.availableSpots > 0
    })
  }, [activeLobbies, targetUserId, user?.userId])

  useEffect(() => {
    if (invitableLobbies.length === 0) {
      setSelectedLobbyId('')
      return
    }
    setSelectedLobbyId(String(invitableLobbies[0].id))
  }, [invitableLobbies])

  useEffect(() => {
    if (!status) {
      return
    }
    const timeoutId = window.setTimeout(() => setStatus(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [status])

  if (!user || !targetUserId) {
    return null
  }

  if (targetUserId === user.userId) {
    onOpenOwnProfile?.()
    return null
  }

  const selectedLobby = invitableLobbies.find((lobby) => String(lobby.id) === selectedLobbyId)
  const inviteAlreadySent = selectedLobby
    ? hasPendingLobbyInvite({
        lobbyId: selectedLobby.id,
        senderId: user.userId,
        receiverId: targetUserId,
      })
    : false

  function handleSendInvite() {
    if (!selectedLobby) {
      return
    }
    sendLobbyInvite({
      lobbyId: selectedLobby.id,
      lobbySport: selectedLobby.sport,
      lobbyLocation: selectedLobby.location,
      senderId: user.userId,
      senderUsername: user.username,
      receiverId: targetUserId,
    })
    setStatus('Lobby invite sent.')
  }

  const displayName = profile?.name || profile?.username || 'Player'
  const displayUsername = profile?.username ? `@${profile.username}` : ''
  const avatarLetter = displayName.trim().charAt(0).toUpperCase() || 'P'

  return (
    <div className="user-quick-profile-overlay" onClick={onClose}>
      <div className="user-quick-profile-modal card" onClick={(event) => event.stopPropagation()}>
        <div className="user-quick-profile-modal__header">
          <h3>Player profile</h3>
          <button type="button" className="button-secondary button-small" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <p className="message error">{error}</p>}
        {status && <p className="message success">{status}</p>}

        <div className="user-quick-profile-modal__identity">
          <div className="user-quick-profile-modal__avatar" aria-hidden="true">
            {avatarLetter}
          </div>
          <div className="user-quick-profile-modal__identity-text">
            <p className="user-quick-profile-modal__name">
              {displayName}
              {relation.isFriend && <span className="badge">Friend</span>}
            </p>
            {displayUsername && <p className="user-quick-profile-modal__username">{displayUsername}</p>}
          </div>
        </div>
        {profile?.bio && <p className="profile-bio">{profile.bio}</p>}

        <div className="user-quick-profile-modal__actions">
          <button type="button" className="button-secondary button-small" onClick={() => onMessage?.(targetUserId)}>
            Message
          </button>

          {relation.outgoingPending && <span className="badge badge-muted">Friend request sent</span>}

          {relation.incomingPending && (
            <>
              <button
                type="button"
                className="button-secondary button-small"
                onClick={() => {
                  acceptFriendRequest({ senderId: targetUserId, receiverId: user.userId })
                  setStatus('Friend request accepted.')
                }}
              >
                Accept
              </button>
              <button
                type="button"
                className="button-danger button-small"
                onClick={() => {
                  declineFriendRequest({ senderId: targetUserId, receiverId: user.userId })
                  setStatus('Friend request declined.')
                }}
              >
                Decline
              </button>
            </>
          )}

          {!relation.isFriend && !relation.outgoingPending && !relation.incomingPending && (
            <button
              type="button"
              className="button-secondary button-small"
              onClick={() => {
                sendFriendRequest({
                  senderId: user.userId,
                  senderUsername: user.username,
                  receiverId: targetUserId,
                  receiverUsername: profile?.username ?? 'Player',
                })
                setStatus('Friend request sent.')
              }}
            >
              Send friend request
            </button>
          )}
        </div>

        <div className="user-quick-profile-modal__invite">
          <h4>Invite to lobby</h4>
          {invitableLobbies.length === 0 ? (
            <p className="hint">Join or create a lobby first, then you can send invites.</p>
          ) : (
            <div className="user-quick-profile-modal__invite-row">
              <select
                className="user-quick-profile-modal__invite-select"
                value={selectedLobbyId}
                onChange={(event) => setSelectedLobbyId(event.target.value)}
              >
                {invitableLobbies.map((lobby) => (
                  <option key={lobby.id} value={String(lobby.id)}>
                    {lobby.sport} - {lobby.location}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="button-secondary button-small"
                onClick={handleSendInvite}
                disabled={!selectedLobby || inviteAlreadySent}
              >
                {inviteAlreadySent ? 'Invite sent' : 'Invite to lobby'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
