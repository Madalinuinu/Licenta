import { useEffect, useMemo, useRef, useState } from 'react'
import ProfileAvatar from '../ProfileAvatar.jsx'
import {
  acceptFriendRequest,
  declineFriendRequest,
  getPendingIncomingRequests,
  listFriends,
  subscribeSocialUpdates,
} from '../../utils/friendRequestsStorage.js'
import {
  getFriendMessages,
  listFriendConversations,
  sendFriendMessage,
  subscribeFriendChatUpdates,
} from '../../utils/friendChatStorage.js'
import {
  getLobbyMessages,
  sendLobbyMessage,
  subscribeLobbyChatUpdates,
} from '../../utils/lobbyChatStorage.js'
import { getOnlineUserIds, subscribePresenceUpdates } from '../../utils/presenceStorage.js'

export default function DashboardSocialPanel({
  user,
  profile,
  myLobbies,
  activeLobbies,
  chatLobbyId,
  chatFriend,
  onOpenLobby,
  onOpenUserProfile,
  onToggleChat,
  onOpenFriendChat,
  onCloseFriendChat,
  onLogout,
  onOpenProfile,
  isCollapsed,
  onToggleCollapsed,
}) {
  const displayName = user?.name || user?.username || 'Player'
  const [socialTick, setSocialTick] = useState(0)
  const [chatText, setChatText] = useState('')
  const [expandedSections, setExpandedSections] = useState({
    friends: true,
    chats: true,
    activeLobbies: true,
  })
  const friendMessagesRef = useRef(null)

  useEffect(() => {
    const unsubscribeSocial = subscribeSocialUpdates(() => setSocialTick((t) => t + 1))
    const unsubscribePresence = subscribePresenceUpdates(() => setSocialTick((t) => t + 1))
    const unsubscribeLobbyChat = subscribeLobbyChatUpdates(() => setSocialTick((t) => t + 1))
    const unsubscribeFriendChat = subscribeFriendChatUpdates(() => setSocialTick((t) => t + 1))
    return () => {
      unsubscribeSocial()
      unsubscribePresence()
      unsubscribeLobbyChat()
      unsubscribeFriendChat()
    }
  }, [])

  useEffect(() => {
    setChatText('')
  }, [chatLobbyId, chatFriend?.friendId])

  useEffect(() => {
    if (!friendMessagesRef.current) {
      return
    }
    friendMessagesRef.current.scrollTop = friendMessagesRef.current.scrollHeight
  }, [chatFriend?.friendId, socialTick])

  useEffect(() => {
    if (chatFriend?.friendId) {
      setExpandedSections((current) => ({ ...current, chats: true }))
    }
  }, [chatFriend?.friendId])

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
  }, [profile?.friends, user, socialTick])

  const friendConversations = useMemo(
    () => (user ? listFriendConversations(user.userId) : []),
    [user, socialTick],
  )

  const chatEntries = useMemo(() => {
    const entries = new Map()

    for (const conversation of friendConversations) {
      entries.set(conversation.friendId, conversation)
    }

    if (chatFriend?.friendId) {
      const existing = entries.get(chatFriend.friendId)
      entries.set(chatFriend.friendId, {
        friendId: chatFriend.friendId,
        friendUsername: chatFriend.friendUsername || existing?.friendUsername || 'Friend',
        lastMessage: existing?.lastMessage ?? null,
        updatedAt: existing?.updatedAt ?? null,
      })
    }

    return Array.from(entries.values()).sort((a, b) => {
      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
      return bTime - aTime
    })
  }, [chatFriend, friendConversations])

  const incoming = user ? getPendingIncomingRequests(user.userId) : []

  const onlineIds = getOnlineUserIds()
  const isSelfOnline = user ? onlineIds.has(user.userId) : false
  const chatLobby = useMemo(
    () => (chatLobbyId ? (activeLobbies ?? []).find((lobby) => lobby.id === chatLobbyId) : null),
    [activeLobbies, chatLobbyId],
  )
  const chatMessages = useMemo(
    () => (chatLobbyId ? getLobbyMessages(chatLobbyId) : []),
    [chatLobbyId, socialTick],
  )
  const friendChatMessages = useMemo(
    () =>
      user?.userId && chatFriend?.friendId
        ? getFriendMessages(user.userId, chatFriend.friendId)
        : [],
    [user?.userId, chatFriend?.friendId, socialTick],
  )

  function toggleSection(sectionKey) {
    setExpandedSections((current) => ({ ...current, [sectionKey]: !current[sectionKey] }))
  }

  function handleSubmitLobbyChat(event) {
    event.preventDefault()
    if (!user?.userId || !chatLobbyId || !chatText.trim()) {
      return
    }
    sendLobbyMessage({
      lobbyId: chatLobbyId,
      senderId: user.userId,
      senderUsername: user.username ?? displayName,
      text: chatText,
    })
    setChatText('')
  }

  function handleSubmitFriendChat(event) {
    event.preventDefault()
    if (!user?.userId || !chatFriend?.friendId || !chatText.trim()) {
      return
    }
    sendFriendMessage({
      senderId: user.userId,
      senderUsername: user.username ?? displayName,
      receiverId: chatFriend.friendId,
      receiverUsername: chatFriend.friendUsername,
      text: chatText,
    })
    setChatText('')
  }

  function openFriendChat(friend) {
    if (!friend?.friendId) {
      return
    }

    if (Number(chatFriend?.friendId) === Number(friend.friendId)) {
      onCloseFriendChat?.()
      return
    }

    setExpandedSections((current) => ({ ...current, chats: true }))
    onOpenFriendChat?.(friend.friendId, friend.friendUsername)
  }

  function renderFriendChat(conversation) {
    return (
      <div className="dashboard-social__chat dashboard-social__chat--inline">
        <div className="dashboard-social__chat-header">
          <p className="dashboard-social__chat-title">@{conversation.friendUsername}</p>
          <button
            type="button"
            className="button-secondary button-small"
            onClick={onCloseFriendChat}
          >
            Close
          </button>
        </div>
        <div className="dashboard-social__chat-messages" ref={friendMessagesRef}>
          {friendChatMessages.length === 0 ? (
            <p className="dashboard-social__empty">No messages yet. Say hello.</p>
          ) : (
            friendChatMessages.map((message) => (
              <div
                key={message.id}
                className={`dashboard-social__chat-message ${
                  message.senderId === user?.userId ? 'is-own' : ''
                }`}
              >
                <p className="dashboard-social__chat-author">{message.senderUsername}</p>
                <p className="dashboard-social__chat-text">{message.text}</p>
              </div>
            ))
          )}
        </div>
        <form className="dashboard-social__chat-form" onSubmit={handleSubmitFriendChat}>
          <input
            type="text"
            value={chatText}
            onChange={(event) => setChatText(event.target.value)}
            placeholder="Message..."
            maxLength={250}
          />
          <button type="submit" className="button-small">
            Send
          </button>
        </form>
      </div>
    )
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
              <button
                type="button"
                className="dashboard-social__profile-avatar-btn"
                onClick={onOpenProfile}
                aria-label="Open profile"
                title="Open profile"
              >
                <ProfileAvatar
                  name={displayName}
                  profilePictureUrl={user?.profilePictureUrl ?? profile?.profilePictureUrl}
                  size="sm"
                  className="dashboard-social__profile-avatar"
                />
              </button>
              <button
                type="button"
                className="dashboard-social__user-details"
                onClick={onOpenProfile}
                aria-label="Open profile"
              >
                <p className="dashboard-social__name">{displayName}</p>
                <p className="dashboard-social__username">
                  @{user?.username}{' '}
                  <span className={`badge ${isSelfOnline ? 'badge-online' : 'badge-offline'}`}>
                    {isSelfOnline ? 'Online' : 'Offline'}
                  </span>
                </p>
              </button>
            </div>

            <section className="dashboard-social__section">
              <button
                type="button"
                className="dashboard-social__section-toggle"
                onClick={() => toggleSection('friends')}
                aria-expanded={expandedSections.friends}
              >
                <h3>Friends</h3>
                <span className={`dashboard-social__section-arrow ${expandedSections.friends ? 'is-open' : ''}`}>
                  ▾
                </span>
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
                            <button
                              type="button"
                              className="username-link-btn dashboard-social__friend-name"
                              onClick={() => onOpenUserProfile?.(f.friendId)}
                              disabled={!f.friendId}
                            >
                              {f.friendUsername}
                            </button>
                            <div className="dashboard-social__friend-actions">
                              <span
                                className={`badge ${
                                  f.friendId && onlineIds.has(f.friendId) ? 'badge-online' : 'badge-offline'
                                }`}
                              >
                                {f.friendId && onlineIds.has(f.friendId) ? 'Online' : 'Offline'}
                              </span>
                              {f.friendId && (
                                <button
                                  type="button"
                                  className="button-secondary button-small dashboard-social__message-btn"
                                  onClick={() => openFriendChat(f)}
                                >
                                  Message
                                </button>
                              )}
                            </div>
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
                            <button
                              type="button"
                              className="username-link-btn dashboard-social__friend-name"
                              onClick={() => onOpenUserProfile?.(r.senderId)}
                              disabled={!r.senderId}
                            >
                              {r.senderUsername}
                            </button>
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

            {chatEntries.length > 0 && (
              <section className="dashboard-social__section">
                <button
                  type="button"
                  className="dashboard-social__section-toggle"
                  onClick={() => toggleSection('chats')}
                  aria-expanded={expandedSections.chats}
                >
                  <h3>Chats</h3>
                  <span className={`dashboard-social__section-arrow ${expandedSections.chats ? 'is-open' : ''}`}>
                    ▾
                  </span>
                </button>
                {expandedSections.chats && (
                  <div className="dashboard-social__section-body">
                    <ul className="dashboard-social__list dashboard-social__chat-list">
                      {chatEntries.map((conversation) => {
                        const isOpen = Number(chatFriend?.friendId) === Number(conversation.friendId)

                        return (
                          <li key={conversation.friendId} className="dashboard-social__chat-item">
                            {isOpen ? (
                              renderFriendChat(conversation)
                            ) : (
                              <button
                                type="button"
                                className="dashboard-social__chat-preview"
                                onClick={() => openFriendChat(conversation)}
                              >
                                <span className="dashboard-social__chat-preview-name">
                                  @{conversation.friendUsername}
                                </span>
                                <span className="dashboard-social__chat-preview-text">
                                  {conversation.lastMessage?.text || 'Start chatting'}
                                </span>
                              </button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </section>
            )}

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
                            onClick={() => onOpenLobby(lobby.id)}
                          >
                            <strong>{lobby.sport}</strong>
                            <span>{lobby.location}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {chatLobby && (
                    <div className="dashboard-social__chat">
                      <p className="dashboard-social__chat-title">
                        Chat - {chatLobby.sport} in {chatLobby.location}
                      </p>
                      <div className="dashboard-social__chat-messages">
                        {chatMessages.length === 0 ? (
                          <p className="dashboard-social__empty">No messages yet. Start the conversation.</p>
                        ) : (
                          chatMessages.map((message) => (
                            <div
                              key={message.id}
                              className={`dashboard-social__chat-message ${
                                message.senderId === user?.userId ? 'is-own' : ''
                              }`}
                            >
                              <p className="dashboard-social__chat-author">{message.senderUsername}</p>
                              <p className="dashboard-social__chat-text">{message.text}</p>
                            </div>
                          ))
                        )}
                      </div>
                      <form className="dashboard-social__chat-form" onSubmit={handleSubmitLobbyChat}>
                        <input
                          type="text"
                          value={chatText}
                          onChange={(event) => setChatText(event.target.value)}
                          placeholder="Type a message..."
                          maxLength={250}
                        />
                        <button type="submit" className="button-small">
                          Send
                        </button>
                      </form>
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => onToggleChat?.(null)}
                      >
                        Close chat
                      </button>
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
