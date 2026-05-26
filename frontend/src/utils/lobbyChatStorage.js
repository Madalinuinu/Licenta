const CHAT_KEY = 'sportlink_lobby_chat_v1'
const CHAT_UPDATED_EVENT = 'sportlink:lobby-chat-updated'

function parseSafe(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

function loadState() {
  const raw = localStorage.getItem(CHAT_KEY)
  const parsed = raw ? parseSafe(raw) : null
  if (!parsed || typeof parsed !== 'object' || !parsed.messagesByLobby) {
    return { messagesByLobby: {} }
  }
  return parsed
}

function saveState(state) {
  localStorage.setItem(CHAT_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(CHAT_UPDATED_EVENT))
}

export function getLobbyMessages(lobbyId) {
  if (!lobbyId) return []
  const state = loadState()
  const messages = state.messagesByLobby[String(lobbyId)]
  return Array.isArray(messages) ? messages : []
}

export function sendLobbyMessage({ lobbyId, senderId, senderUsername, text }) {
  if (!lobbyId || !senderId || !senderUsername || !text?.trim()) return

  const state = loadState()
  const key = String(lobbyId)
  const current = Array.isArray(state.messagesByLobby[key]) ? state.messagesByLobby[key] : []

  current.push({
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    senderId,
    senderUsername,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  })

  state.messagesByLobby[key] = current.slice(-150)
  saveState(state)
}

export function subscribeLobbyChatUpdates(onUpdate) {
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

