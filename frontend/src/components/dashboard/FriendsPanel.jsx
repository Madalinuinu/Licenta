import { useEffect, useMemo, useState } from 'react'
import ProfilePanel from './ProfilePanel.jsx'
import {
  acceptFriendRequest,
  blockUser,
  declineFriendRequest,
  getPendingIncomingRequests,
  getPendingOutgoingRequests,
  getPendingRelationship,
  isBlockedRelationship,
  listBlockedUsers,
  listFriends,
  removeFriend,
  sendFriendRequest,
  subscribeSocialUpdates,
  unblockUser,
} from '../../utils/friendRequestsStorage.js'
import { listKnownUsers, subscribeKnownUsersUpdates } from '../../utils/knownUsersStorage.js'
import { getOnlineUserIds, subscribePresenceUpdates } from '../../utils/presenceStorage.js'

export default function FriendsPanel({ user, profile, activeLobbies, onMessageUser }) {
  const [query, setQuery] = useState('')
  const [viewedUserId, setViewedUserId] = useState(null)
  const [viewedFriendUsername, setViewedFriendUsername] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    const unsubSocial = subscribeSocialUpdates(() => setRefreshTick((v) => v + 1))
    const unsubKnown = subscribeKnownUsersUpdates(() => setRefreshTick((v) => v + 1))
    const unsubPresence = subscribePresenceUpdates(() => setRefreshTick((v) => v + 1))
    return () => {
      unsubSocial()
      unsubKnown()
      unsubPresence()
    }
  }, [])

  const onlineIds = getOnlineUserIds()

  const friends = useMemo(() => {
    const merged = new Map()

    const localFriends = user ? listFriends(user.userId) : []
    for (const f of localFriends) {
      merged.set(`id:${f.friendId}`, { friendId: f.friendId, friendUsername: f.friendUsername })
    }

    const profileFriends = Array.isArray(profile?.friends) ? profile.friends : []
    for (const f of profileFriends) {
      const friendId = f.id ?? f.userId ?? null
      const friendUsername = f.username ?? f.name ?? null
      if (!friendUsername) continue
      const key = friendId ? `id:${friendId}` : `name:${friendUsername.toLowerCase()}`
      if (!merged.has(key)) {
        merged.set(key, { friendId, friendUsername })
      }
    }

    return Array.from(merged.values()).sort((a, b) => a.friendUsername.localeCompare(b.friendUsername))
  }, [profile?.friends, user, refreshTick])

  const blockedUsers = useMemo(
    () => (user ? listBlockedUsers(user.userId) : []),
    [user, refreshTick],
  )

  const incoming = user ? getPendingIncomingRequests(user.userId) : []
  const outgoing = user ? getPendingOutgoingRequests(user.userId) : []

  const suggestions = useMemo(() => {
    if (!user) return []
    const term = query.trim().toLowerCase()
    if (!term) {
      return []
    }

    const known = new Map()
    for (const u of listKnownUsers()) {
      if (!u?.id || !u?.username) continue
      if (u.id === user.userId) continue
      known.set(u.id, { id: u.id, username: u.username })
    }

    for (const lobby of activeLobbies ?? []) {
      if (!lobby?.hostId || !lobby?.hostUsername) continue
      if (lobby.hostId === user.userId) continue
      known.set(lobby.hostId, { id: lobby.hostId, username: lobby.hostUsername })
    }

    const friendIdSet = new Set(
      friends
        .map((friend) => friend.friendId)
        .filter(Boolean)
        .map((id) => String(id)),
    )
    const friendUsernameSet = new Set(friends.map((friend) => friend.friendUsername.toLowerCase()))

    const all = Array.from(known.values()).filter((candidate) => {
      const candidateId = String(candidate.id)
      const candidateUsername = candidate.username.toLowerCase()
      if (!candidateUsername.includes(term)) {
        return false
      }
      if (friendIdSet.has(candidateId)) {
        return false
      }
      if (friendUsernameSet.has(candidateUsername)) {
        return false
      }
      if (isBlockedRelationship(user.userId, candidate.id).isBlocked) {
        return false
      }
      return true
    })
    return all.sort((a, b) => a.username.localeCompare(b.username)).slice(0, 12)
  }, [activeLobbies, friends, query, user])

  function handleOpenProfile(userId, friendUsername = '') {
    if (!userId) {
      return
    }
    setViewedUserId(String(userId))
    setViewedFriendUsername(friendUsername)
  }

  function handleBackToFriendsList() {
    setViewedUserId(null)
    setViewedFriendUsername('')
  }

  function handleRemoveFriend(friend) {
    if (!user?.userId || !friend?.friendId) {
      return
    }
    removeFriend({ userId: user.userId, friendId: friend.friendId })
    if (String(viewedUserId) === String(friend.friendId)) {
      setViewedUserId(null)
      setViewedFriendUsername('')
    }
  }

  function handleBlockFriend(friend) {
    if (!user?.userId || !friend?.friendId) {
      return
    }
    blockUser({
      blockerId: user.userId,
      blockerUsername: user.username,
      blockedId: friend.friendId,
      blockedUsername: friend.friendUsername,
    })
    if (String(viewedUserId) === String(friend.friendId)) {
      setViewedUserId(null)
      setViewedFriendUsername('')
    }
  }

  function handleUnblock(blockedUser) {
    if (!user?.userId || !blockedUser?.blockedId) {
      return
    }
    unblockUser({ blockerId: user.userId, blockedId: blockedUser.blockedId })
  }

  if (viewedUserId) {
    return (
      <ProfilePanel
        viewedUserId={viewedUserId}
        viewedFriendUsername={viewedFriendUsername}
        onBack={handleBackToFriendsList}
        backLabel="Back to friends"
        onMessage={onMessageUser}
      />
    )
  }

  return (
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Friends</h2>
        <p className="dashboard-panel__subtitle">Find and connect with other SportLink players.</p>
      </header>

      <section className="card dashboard-panel__card">
        <h3>Search people</h3>
        <input
          type="search"
          placeholder="Search by username..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="friends-search-results">
          {!query.trim() ? null : suggestions.length === 0 ? (
            <p className="dashboard-panel__placeholder">No matching usernames found.</p>
          ) : (
            suggestions.map((candidate) => {
              const relation = getPendingRelationship({
                currentUserId: user?.userId,
                otherUserId: candidate.id,
              })

              return (
                <div key={candidate.id} className="friends-search-row">
                  <button
                    type="button"
                    className="username-link-btn dashboard-social__friend-name friends-search-row__profile"
                    onClick={() => handleOpenProfile(candidate.id, candidate.username)}
                  >
                    {candidate.username}
                  </button>
                  <div className="friends-search-actions">
                    {relation.isFriend && <span className="badge">Friend</span>}
                    {relation.outgoingPending && <span className="badge badge-muted">Requested</span>}
                    {relation.incomingPending && (
                      <>
                        <button
                          type="button"
                          className="button-secondary button-small"
                          onClick={() => acceptFriendRequest({ senderId: candidate.id, receiverId: user.userId })}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="button-danger button-small"
                          onClick={() => declineFriendRequest({ senderId: candidate.id, receiverId: user.userId })}
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {!relation.isFriend && !relation.outgoingPending && !relation.incomingPending && (
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() =>
                          sendFriendRequest({
                            senderId: user.userId,
                            senderUsername: user.username,
                            receiverId: candidate.id,
                            receiverUsername: candidate.username,
                          })
                        }
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </section>

      {incoming.length > 0 && (
        <section className="card dashboard-panel__card">
          <h3>Incoming requests</h3>
          <div className="friends-search-results">
            {incoming.map((request) => (
              <div key={request.id} className="friends-search-row">
                <button
                  type="button"
                  className="username-link-btn dashboard-social__friend-name friends-search-row__profile"
                  onClick={() => handleOpenProfile(request.senderId, request.senderUsername)}
                >
                  {request.senderUsername}
                </button>
                <div className="friends-search-actions">
                  <button
                    type="button"
                    className="button-secondary button-small"
                    onClick={() => acceptFriendRequest({ senderId: request.senderId, receiverId: user.userId })}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="button-danger button-small"
                    onClick={() => declineFriendRequest({ senderId: request.senderId, receiverId: user.userId })}
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card dashboard-panel__card">
        <h3>Your friends</h3>
        {friends.length === 0 ? (
          <p className="dashboard-panel__placeholder">You do not have friends yet.</p>
        ) : (
          <div className="friends-search-results">
            {friends.map((friend) => (
              <div key={`${friend.friendId ?? 'na'}-${friend.friendUsername}`} className="friends-search-row">
                <button
                  type="button"
                  className="username-link-btn dashboard-social__friend-name friends-search-row__profile"
                  onClick={() => handleOpenProfile(friend.friendId, friend.friendUsername)}
                  disabled={!friend.friendId}
                >
                  {friend.friendUsername}
                </button>
                <div className="friends-search-actions">
                  <span
                    className={`badge ${
                      friend.friendId && onlineIds.has(friend.friendId) ? 'badge-online' : 'badge-offline'
                    }`}
                  >
                    {friend.friendId && onlineIds.has(friend.friendId) ? 'Online' : 'Offline'}
                  </span>
                  {friend.friendId && (
                    <>
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => onMessageUser?.(friend.friendId, friend.friendUsername)}
                      >
                        Message
                      </button>
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => handleRemoveFriend(friend)}
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        className="button-danger button-small"
                        onClick={() => handleBlockFriend(friend)}
                      >
                        Block
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card dashboard-panel__card">
        <h3>Block list</h3>
        {blockedUsers.length === 0 ? (
          <p className="dashboard-panel__placeholder">You have not blocked anyone.</p>
        ) : (
          <div className="friends-search-results">
            {blockedUsers.map((blockedUser) => (
              <div key={blockedUser.blockedId} className="friends-search-row">
                <button
                  type="button"
                  className="username-link-btn dashboard-social__friend-name friends-search-row__profile"
                  onClick={() => handleOpenProfile(blockedUser.blockedId, blockedUser.blockedUsername)}
                >
                  {blockedUser.blockedUsername}
                </button>
                <div className="friends-search-actions">
                  <span className="badge badge-muted">Blocked</span>
                  <button
                    type="button"
                    className="button-secondary button-small"
                    onClick={() => handleUnblock(blockedUser)}
                  >
                    Unblock
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {outgoing.length > 0 && (
        <section className="card dashboard-panel__card">
          <h3>Sent requests</h3>
          <div className="friends-search-results">
            {outgoing.map((request) => (
              <div key={request.id} className="friends-search-row">
                <button
                  type="button"
                  className="username-link-btn dashboard-social__friend-name friends-search-row__profile"
                  onClick={() => handleOpenProfile(request.receiverId, request.receiverUsername)}
                >
                  {request.receiverUsername}
                </button>
                <span className="badge badge-muted">Requested</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
