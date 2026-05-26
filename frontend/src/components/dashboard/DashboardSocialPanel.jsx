import { useEffect, useMemo, useState } from 'react'
import {
  acceptFriendRequest,
  declineFriendRequest,
  getPendingIncomingRequests,
  listFriends,
  subscribeSocialUpdates,
} from '../../utils/friendRequestsStorage.js'
import { getOnlineUserIds, subscribePresenceUpdates } from '../../utils/presenceStorage.js'
import { getLobbyMessages, sendLobbyMessage, subscribeLobbyChatUpdates } from '../../utils/lobbyChatStorage.js'

export default function DashboardSocialPanel({
  user,
  profile,
  myLobbies,
  activeLobbies,
  chatLobbyId,
  onOpenChat,
  onLogout,
  isCollapsed,
  onToggleCollapsed,
}) {
  const displayName = user?.name || user?.username || 'Player'
  const [, setSocialTick] = useState(0)
  const [expandedSections, setExpandedSections] = useState({
    friends: true,
    activeLobbies: true,
    chat: true,
  })
  const [chatInput, setChatInput] = useState('')

  useEffect(() => {
    const unsubscribeSocial = subscribeSocialUpdates(() => setSocialTick((t) => t + 1))
    const unsubscribePresence = subscribePresenceUpdates(() => setSocialTick((t) => t + 1))
    const unsubscribeChat = subscribeLobbyChatUpdates(() => setSocialTick((t) => t + 1))
    return () => {
      unsubscribeSocial()
      unsubscribePresence()
      unsubscribeChat()
    }
  }, [])

  const chatLobbies = myLobbies

  const friends = useMemo(() => {
    const merged = new Map()

    const localFriends = user ? listFriends(user.userId) : []
    for (const f of localFriends) {
      const key = `id:${f.friendId}`
      merged.set(key, {
        friendId: f.friendId,
        friendUsername: f.friendUsername,
      })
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

    return Array.from(merged.values())
  }, [profile?.friends, user])
  const incoming = user ? getPendingIncomingRequests(user.userId) : []

  const onlineIds = getOnlineUserIds()
  const isSelfOnline = user ? onlineIds.has(user.userId) : false
  const selectedChatLobby = useMemo(() => {
    if (!chatLobbyId) return null
    return [...(activeLobbies ?? []), ...(myLobbies ?? [])].find((lobby) => lobby.id === chatLobbyId) ?? null
  }, [activeLobbies, chatLobbyId, myLobbies])
  const chatMessages = chatLobbyId ? getLobbyMessages(chatLobbyId) : []

  function toggleSection(sectionKey) {
    setExpandedSections((current) => ({ ...current, [sectionKey]: !current[sectionKey] }))
  }

  function handleSendChat(event) {
    event.preventDefault()
    if (!user || !selectedChatLobby || !chatInput.trim()) {
      return
    }
    sendLobbyMessage({
      lobbyId: selectedChatLobby.id,
      senderId: user.userId,
      senderUsername: user.username,
      text: chatInput,
    })
    setChatInput('')
  }

  return (
    <aside className={`dashboard-social ${isCollapsed ? 'is-collapsed' : ''}`}>
      <button
        type="button"
        className="dashboard-social__collapse-btn"
        onClick={onToggleCollapsed}
        aria-label={isCollapsed ? 'Open social panel' : 'Close social panel'}
        title={isCollapsed ? 'Open social panel' : 'Close social panel'}
      >
        <span className={`dashboard-social__collapse-icon ${isCollapsed ? 'is-collapsed' : ''}`}>❯</span>
      </button>

      {!isCollapsed && (
        <>
          <div className="dashboard-social__body">
        <div className="dashboard-social__user">
          <div className="dashboard-social__avatar" aria-hidden="true">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="dashboard-social__name">{displayName}</p>
            <p className="dashboard-social__username">
              @{user?.username}{' '}
              <span className={`badge ${isSelfOnline ? 'badge-online' : 'badge-offline'}`}>
                {isSelfOnline ? 'Online' : 'Offline'}
              </span>
            </p>
          </div>
        </div>

        <section className="dashboard-social__section">
          <button
            type="button"
            className="dashboard-social__section-toggle"
            onClick={() => toggleSection('friends')}
            aria-expanded={expandedSections.friends}
          >
            <h3>Friends</h3>
            <span className={`dashboard-social__section-arrow ${expandedSections.friends ? 'is-open' : ''}`}>▾</span>
          </button>
          {expandedSections.friends && (
            <div className="dashboard-social__section-body">
              {friends.length === 0 ? (
                <p className="dashboard-social__empty">No friends yet. Connect with players from lobbies.</p>
              ) : (
                <ul className="dashboard-social__list">
                  {friends.map((f) => (
                    <li key={`${f.friendId ?? 'na'}-${f.friendUsername}`}>
                      <div className="dashboard-social__friend-row">
                        <span className="dashboard-social__friend-name">{f.friendUsername}</span>
                        <span
                          className={`badge ${
                            f.friendId && onlineIds.has(f.friendId) ? 'badge-online' : 'badge-offline'
                          }`}
                        >
                          {f.friendId && onlineIds.has(f.friendId) ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {incoming.length > 0 && (
                <ul className="dashboard-social__list dashboard-social__requests">
                  {incoming.map((r) => (
                    <li key={r.id}>
                      <div className="dashboard-social__friend-row">
                        <span className="dashboard-social__friend-name">{r.senderUsername}</span>
                        <div className="dashboard-social__friend-actions">
                          <button
                            type="button"
                            className="button-secondary button-small"
                            onClick={() => acceptFriendRequest({ senderId: r.senderId, receiverId: user.userId })}
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            className="button-danger button-small"
                            onClick={() => declineFriendRequest({ senderId: r.senderId, receiverId: user.userId })}
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className="dashboard-social__section">
          <button
            type="button"
            className="dashboard-social__section-toggle"
            onClick={() => toggleSection('activeLobbies')}
            aria-expanded={expandedSections.activeLobbies}
          >
            <h3>Active lobbies</h3>
            <span className={`dashboard-social__section-arrow ${expandedSections.activeLobbies ? 'is-open' : ''}`}>
              ▾
            </span>
          </button>
          {expandedSections.activeLobbies && (
            <div className="dashboard-social__section-body">
              {(activeLobbies ?? []).length === 0 ? (
                <p className="dashboard-social__empty">No active lobbies right now.</p>
              ) : (
                <ul className="dashboard-social__list">
                  {(activeLobbies ?? []).map((lobby) => (
                    <li key={lobby.id}>
                      <button
                        type="button"
                        className="dashboard-social__lobby-btn"
                        onClick={() => onOpenChat(lobby.id)}
                      >
                        <strong>{lobby.sport}</strong>
                        <span>{lobby.location}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className="dashboard-social__section">
          <button
            type="button"
            className="dashboard-social__section-toggle"
            onClick={() => toggleSection('chat')}
            aria-expanded={expandedSections.chat}
          >
            <h3>Chat</h3>
            <span className={`dashboard-social__section-arrow ${expandedSections.chat ? 'is-open' : ''}`}>▾</span>
          </button>
          {expandedSections.chat && (
            <div className="dashboard-social__section-body">
              {chatLobbies.length === 0 ? (
                <p className="dashboard-social__empty">No lobbies available for chat yet.</p>
              ) : (
                <ul className="dashboard-social__list">
                  {chatLobbies.map((lobby) => (
                    <li key={lobby.id}>
                      <button type="button" className="dashboard-social__lobby-btn" onClick={() => onOpenChat(lobby.id)}>
                        <strong>{lobby.sport}</strong>
                        <span>{lobby.location}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {selectedChatLobby && (
                <div className="dashboard-social__chat">
                  <p className="dashboard-social__chat-title">
                    {selectedChatLobby.sport} — {selectedChatLobby.location}
                  </p>
                  <div className="dashboard-social__chat-messages">
                    {chatMessages.length === 0 ? (
                      <p className="dashboard-social__empty">No messages yet.</p>
                    ) : (
                      chatMessages.map((message) => (
                        <div
                          key={message.id}
                          className={`dashboard-social__chat-message ${
                            message.senderId === user?.userId ? 'is-own' : ''
                          }`}
                        >
                          <p className="dashboard-social__chat-author">@{message.senderUsername}</p>
                          <p className="dashboard-social__chat-text">{message.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form className="dashboard-social__chat-form" onSubmit={handleSendChat}>
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(event) => setChatInput(event.target.value)}
                      placeholder="Write a message..."
                    />
                    <button type="submit" className="button-secondary">
                      Send
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </section>
          </div>

          <div className="dashboard-social__footer">
            <button type="button" className="dashboard-logout-btn" onClick={onLogout}>
              Log out
            </button>
          </div>
        </>
      )}
    </aside>
  )
}
