const LOBBY_INVITES_KEY = 'sportlink_lobby_invites_v1'
const LOBBY_INVITES_UPDATED_EVENT = 'sportlink:lobby-invites-updated'

function parseSafe(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

function loadState() {
  const raw = localStorage.getItem(LOBBY_INVITES_KEY)
  const parsed = raw ? parseSafe(raw) : null
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.invites)) {
    return { invites: [] }
  }
  return parsed
}

function saveState(state) {
  localStorage.setItem(LOBBY_INVITES_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(LOBBY_INVITES_UPDATED_EVENT))
}

export function sendLobbyInvite({ lobbyId, lobbySport, lobbyLocation, senderId, senderUsername, receiverId }) {
  if (!lobbyId || !senderId || !receiverId || senderId === receiverId) {
    return
  }

  const state = loadState()
  const hasPending = state.invites.some(
    (invite) =>
      invite.status === 'pending' &&
      invite.lobbyId === lobbyId &&
      invite.senderId === senderId &&
      invite.receiverId === receiverId,
  )
  if (hasPending) {
    return
  }

  state.invites.push({
    id: `${Date.now()}:${senderId}->${receiverId}:lobby:${lobbyId}`,
    lobbyId,
    lobbySport: lobbySport ?? '',
    lobbyLocation: lobbyLocation ?? '',
    senderId,
    senderUsername: senderUsername ?? 'Player',
    receiverId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  })
  saveState(state)
}

export function getPendingIncomingLobbyInvites(userId) {
  if (!userId) return []
  const state = loadState()
  return state.invites.filter((invite) => invite.receiverId === userId && invite.status === 'pending')
}

export function hasPendingLobbyInvite({ lobbyId, senderId, receiverId }) {
  if (!lobbyId || !senderId || !receiverId) {
    return false
  }
  const state = loadState()
  return state.invites.some(
    (invite) =>
      invite.status === 'pending' &&
      invite.lobbyId === lobbyId &&
      invite.senderId === senderId &&
      invite.receiverId === receiverId,
  )
}

export function markLobbyInviteAccepted({ inviteId, receiverId }) {
  if (!inviteId || !receiverId) {
    return
  }
  const state = loadState()
  let changed = false
  for (const invite of state.invites) {
    if (invite.id === inviteId && invite.receiverId === receiverId && invite.status === 'pending') {
      invite.status = 'accepted'
      invite.updatedAt = new Date().toISOString()
      changed = true
    }
  }
  if (changed) {
    saveState(state)
  }
}

export function declineLobbyInvite({ inviteId, receiverId }) {
  if (!inviteId || !receiverId) {
    return
  }
  const state = loadState()
  let changed = false
  for (const invite of state.invites) {
    if (invite.id === inviteId && invite.receiverId === receiverId && invite.status === 'pending') {
      invite.status = 'declined'
      invite.updatedAt = new Date().toISOString()
      changed = true
    }
  }
  if (changed) {
    saveState(state)
  }
}

export function subscribeLobbyInvitesUpdates(onUpdate) {
  const handleCustom = () => onUpdate()
  const handleStorage = (event) => {
    if (event.key === LOBBY_INVITES_KEY) {
      onUpdate()
    }
  }

  window.addEventListener(LOBBY_INVITES_UPDATED_EVENT, handleCustom)
  window.addEventListener('storage', handleStorage)
  return () => {
    window.removeEventListener(LOBBY_INVITES_UPDATED_EVENT, handleCustom)
    window.removeEventListener('storage', handleStorage)
  }
}
