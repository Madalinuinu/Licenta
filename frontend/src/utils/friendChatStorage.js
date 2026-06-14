const CHAT_KEY = 'sportlink_friend_chat_v1'
const CHAT_UPDATED_EVENT = 'sportlink:friend-chat-updated'

function parseSafe(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

function normalizePair(userIdA, userIdB) {
  const a = String(userIdA)
  const b = String(userIdB)
  return a < b ? `${a}:${b}` : `${b}:${a}`
}

function loadState() {
  const raw = localStorage.getItem(CHAT_KEY)
  const parsed = raw ? parseSafe(raw) : null
  if (!parsed || typeof parsed !== 'object' || !parsed.conversations) {
    return { conversations: {} }
  }
  return parsed
}

function saveState(state) {
  localStorage.setItem(CHAT_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(CHAT_UPDATED_EVENT))
}

function getConversationMeta(state, pairKey) {
  if (!state.conversations[pairKey]) {
    state.conversations[pairKey] = { messages: [], participantIds: [] }
  }
  return state.conversations[pairKey]
}

export function getFriendMessages(userId, friendId) {
  if (!userId || !friendId) {
    return []
  }
  const state = loadState()
  const conversation = state.conversations[normalizePair(userId, friendId)]
  return Array.isArray(conversation?.messages) ? conversation.messages : []
}

export function sendFriendMessage({
  senderId,
  senderUsername,
  receiverId,
  receiverUsername,
  text,
}) {
  if (!senderId || !receiverId || !senderUsername || !text?.trim()) {
    return
  }

  const state = loadState()
  const pairKey = normalizePair(senderId, receiverId)
  const conversation = getConversationMeta(state, pairKey)

  conversation.participantIds = [Number(senderId), Number(receiverId)]
  conversation.participantUsernames = {
    [String(senderId)]: senderUsername,
    [String(receiverId)]: receiverUsername || 'Player',
  }

  conversation.messages.push({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    senderId: Number(senderId),
    senderUsername,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  })

  conversation.messages = conversation.messages.slice(-150)
  conversation.updatedAt = new Date().toISOString()
  state.conversations[pairKey] = conversation
  saveState(state)
}

export function listFriendConversations(userId) {
  if (!userId) {
    return []
  }

  const state = loadState()
  const results = []

  for (const [pairKey, conversation] of Object.entries(state.conversations)) {
    const messages = Array.isArray(conversation?.messages) ? conversation.messages : []
    if (messages.length === 0) {
      continue
    }

    const participantIds = Array.isArray(conversation.participantIds)
      ? conversation.participantIds.map(Number)
      : pairKey.split(':').map(Number)

    const friendId = participantIds.find((id) => id !== Number(userId))
    if (!friendId) {
      continue
    }

    const usernames = conversation.participantUsernames || {}
    const lastMessage = messages[messages.length - 1]

    results.push({
      friendId,
      friendUsername: usernames[String(friendId)] || `User ${friendId}`,
      lastMessage,
      updatedAt: conversation.updatedAt || lastMessage.createdAt,
    })
  }

  return results.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  )
}

export function subscribeFriendChatUpdates(onUpdate) {
  const handleCustom = () => onUpdate()
  const handleStorage = (event) => {
    if (event.key === CHAT_KEY) {
      onUpdate()
    }
  }

  window.addEventListener(CHAT_UPDATED_EVENT, handleCustom)
  window.addEventListener('storage', handleStorage)

  return () => {
    window.removeEventListener(CHAT_UPDATED_EVENT, handleCustom)
    window.removeEventListener('storage', handleStorage)
  }
}
