import { useEffect, useMemo, useState } from 'react'
import {
  getPendingCommunityJoinRequests,
  getPendingCommunityInvites,
  respondToCommunityJoinRequest,
  respondToCommunityInvite,
  subscribeCommunitiesUpdates,
} from '../../utils/communitiesStorage.js'

export default function NotificationsPanel({ user, invites, onViewLobby, onAccept, onDecline }) {
  const [refreshTick, setRefreshTick] = useState(0)
  const [communityStatus, setCommunityStatus] = useState('')
  const [communityError, setCommunityError] = useState('')

  useEffect(() => {
    const unsubscribe = subscribeCommunitiesUpdates(() => setRefreshTick((value) => value + 1))
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!communityStatus && !communityError) {
      return
    }
    const timeoutId = window.setTimeout(() => {
      setCommunityStatus('')
      setCommunityError('')
    }, 3000)
    return () => window.clearTimeout(timeoutId)
  }, [communityStatus, communityError])

  const communityInvites = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return getPendingCommunityInvites(user.userId)
  }, [refreshTick, user?.userId])

  const communityJoinRequests = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return getPendingCommunityJoinRequests(user.userId)
  }, [refreshTick, user?.userId])

  function handleCommunityInviteDecision(invite, accept) {
    if (!user?.userId) {
      return
    }
    try {
      respondToCommunityInvite({
        inviteId: invite.id,
        receiverId: user.userId,
        accept,
      })
      setCommunityStatus(accept ? `You joined ${invite.communityName}.` : 'Community invite declined.')
    } catch (inviteError) {
      setCommunityError(inviteError.message)
    }
  }

  function handleCommunityJoinRequestDecision(request, accept) {
    if (!user?.userId) {
      return
    }
    try {
      respondToCommunityJoinRequest({
        requestId: request.id,
        hostUserId: user.userId,
        accept,
      })
      setCommunityStatus(
        accept
          ? `@${request.requesterUsername} joined ${request.communityName}.`
          : `Join request from @${request.requesterUsername} declined.`,
      )
    } catch (requestError) {
      setCommunityError(requestError.message)
    }
  }

  return (
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Notifications</h2>
        <p className="dashboard-panel__subtitle">Pending invites and updates.</p>
      </header>

      {communityStatus && <p className="message success">{communityStatus}</p>}
      {communityError && <p className="message error">{communityError}</p>}

      <section className="card dashboard-panel__card">
        <h3>Lobby invitations</h3>
        {invites.length === 0 ? (
          <p className="dashboard-panel__placeholder">No pending lobby invitations.</p>
        ) : (
          <div className="dashboard-social__requests">
            {invites.map((invite) => (
              <div key={invite.id} className="dashboard-social__friend-row dashboard-social__invite-row">
                <div className="dashboard-social__invite-text">
                  <strong>@{invite.senderUsername}</strong> invited you to{' '}
                  <em>
                    {invite.lobbySport} - {invite.lobbyLocation}
                  </em>
                </div>
                <div className="dashboard-social__friend-actions notifications-panel__actions">
                  <button type="button" className="button-secondary button-small" onClick={() => onViewLobby?.(invite)}>
                    View lobby
                  </button>
                  <button type="button" className="button-secondary button-small" onClick={() => onAccept?.(invite)}>
                    Accept & Join
                  </button>
                  <button
                    type="button"
                    className="button-danger button-small notifications-panel__decline-btn"
                    onClick={() => onDecline?.(invite)}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card dashboard-panel__card">
        <h3>Community</h3>
        {communityInvites.length === 0 && communityJoinRequests.length === 0 ? (
          <p className="dashboard-panel__placeholder">No pending community notifications.</p>
        ) : (
          <div className="dashboard-social__requests">
            {communityJoinRequests.length > 0 && (
              <>
                <p className="notifications-panel__subsection-title">Join requests for your communities</p>
                {communityJoinRequests.map((request) => (
                  <div key={request.id} className="dashboard-social__friend-row dashboard-social__invite-row">
                    <div className="dashboard-social__invite-text">
                      <strong>@{request.requesterUsername}</strong> requested to join your community{' '}
                      <em>{request.communityName}</em>
                    </div>
                    <div className="dashboard-social__friend-actions notifications-panel__actions">
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => handleCommunityJoinRequestDecision(request, true)}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="button-danger button-small notifications-panel__decline-btn"
                        onClick={() => handleCommunityJoinRequestDecision(request, false)}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
            {communityInvites.length > 0 && (
              <>
                {communityJoinRequests.length > 0 && (
                  <p className="notifications-panel__subsection-title">Community invites</p>
                )}
                {communityInvites.map((invite) => (
                  <div key={invite.id} className="dashboard-social__friend-row dashboard-social__invite-row">
                    <div className="dashboard-social__invite-text">
                      <strong>@{invite.senderUsername}</strong> invited you to <em>{invite.communityName}</em>
                    </div>
                    <div className="dashboard-social__friend-actions notifications-panel__actions">
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => handleCommunityInviteDecision(invite, true)}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="button-danger button-small notifications-panel__decline-btn"
                        onClick={() => handleCommunityInviteDecision(invite, false)}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
