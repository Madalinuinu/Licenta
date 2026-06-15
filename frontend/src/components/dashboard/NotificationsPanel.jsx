import { useEffect, useMemo, useState } from 'react'
import {
  getPendingCommunityJoinRequests,
  getPendingCommunityInvites,
  respondToCommunityJoinRequest,
  respondToCommunityInvite,
  subscribeCommunitiesUpdates,
} from '../../utils/communitiesStorage.js'
import {
  buildGoogleMapsLocationUrl,
  buildLobbyNotificationFeed,
  dismissLobbyReminder,
  markLobbyNotificationRead,
  subscribeLobbyNotificationsUpdates,
} from '../../utils/lobbyNotificationsStorage.js'

export default function NotificationsPanel({
  user,
  invites,
  activeLobbies = [],
  onViewLobby,
  onAccept,
  onDecline,
  onOpenLobby,
}) {
  const [refreshTick, setRefreshTick] = useState(0)
  const [timeTick, setTimeTick] = useState(0)
  const [communityStatus, setCommunityStatus] = useState('')
  const [communityError, setCommunityError] = useState('')

  useEffect(() => {
    const unsubscribe = subscribeCommunitiesUpdates(() => setRefreshTick((value) => value + 1))
    return unsubscribe
  }, [])

  useEffect(() => {
    const unsubscribe = subscribeLobbyNotificationsUpdates(() => setRefreshTick((value) => value + 1))
    return unsubscribe
  }, [])

  useEffect(() => {
    const intervalId = window.setInterval(() => setTimeTick((value) => value + 1), 60_000)
    return () => window.clearInterval(intervalId)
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

  const lobbyNotifications = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return buildLobbyNotificationFeed({
      userId: user.userId,
      activeLobbies,
    })
  }, [activeLobbies, refreshTick, timeTick, user?.userId])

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

  function handleOpenLobbyNotification(notification) {
    if (!notification?.lobbyId) {
      return
    }

    if (notification.type === 'joined') {
      markLobbyNotificationRead({ notificationId: notification.id, userId: user.userId })
    } else {
      dismissLobbyReminder({ reminderKey: notification.id, userId: user.userId })
    }

    onOpenLobby?.(notification.lobbyId)
  }

  function handleDismissLobbyNotification(notification) {
    if (!user?.userId || !notification) {
      return
    }

    if (notification.type === 'joined') {
      markLobbyNotificationRead({ notificationId: notification.id, userId: user.userId })
      return
    }

    dismissLobbyReminder({ reminderKey: notification.id, userId: user.userId })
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
        <h3>Lobby notifications</h3>
        {lobbyNotifications.length === 0 ? (
          <p className="dashboard-panel__placeholder">No lobby updates yet.</p>
        ) : (
          <div className="dashboard-social__requests notifications-panel__lobby-feed">
            {lobbyNotifications.map((notification) => {
              const mapsUrl = buildGoogleMapsLocationUrl(
                notification.location,
                notification.locationLat,
                notification.locationLon,
                notification.sport,
              )

              return (
                <div
                  key={notification.id}
                  className={`dashboard-social__friend-row dashboard-social__invite-row lobby-notification-row ${
                    notification.isUnread ? 'lobby-notification-row--unread' : ''
                  }`}
                >
                  <div className="dashboard-social__invite-text">
                    {notification.type === 'joined' && (
                      <>
                        You joined <em>{notification.sport}</em> at <em>{notification.location}</em>.
                      </>
                    )}
                    {notification.type === 'today_reminder' && (
                      <>
                        The lobby you joined — <em>{notification.sport}</em> at <em>{notification.location}</em> — will
                        be today!
                      </>
                    )}
                    {notification.type === 'soon_reminder' && (
                      <>
                        Less than 1 hour until <em>{notification.sport}</em> starts —{' '}
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="lobby-location-link"
                          onClick={(event) => event.stopPropagation()}
                        >
                          see location
                        </a>
                      </>
                    )}
                  </div>
                  <div className="dashboard-social__friend-actions notifications-panel__actions">
                    {(notification.type === 'joined' || notification.type === 'today_reminder') && (
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => handleOpenLobbyNotification(notification)}
                      >
                        {notification.type === 'joined' ? 'Open to see' : 'Open lobby'}
                      </button>
                    )}
                    {notification.type === 'soon_reminder' && (
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => handleOpenLobbyNotification(notification)}
                      >
                        Open lobby
                      </button>
                    )}
                    {notification.isUnread && (
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => handleDismissLobbyNotification(notification)}
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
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
