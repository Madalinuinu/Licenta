const PRESENCE_KEY = 'sportlink_presence_v1'
const PRESENCE_UPDATED_EVENT = 'sportlink:presence-updated'
const PRESENCE_SESSION_KEY = 'sportlink_presence_session_id'
const ONLINE_WINDOW_MS = 90_000

function safeParse(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

function loadPresence() {
  const raw = localStorage.getItem(PRESENCE_KEY)
  const parsed = raw ? safeParse(raw) : null
  if (!parsed || typeof parsed !== 'object') {
    return { sessions: {} }
  }

  // Backward compatibility with old shape ({ users: { id: {...} } }).
  if (parsed.users && typeof parsed.users === 'object' && !parsed.sessions) {
    const migratedSessions = {}
    for (const [userId, value] of Object.entries(parsed.users)) {
      if (!value || typeof value !== 'object') continue
      migratedSessions[`legacy-${userId}`] = {
        userId: Number(userId),
        status: value.status === 'online' ? 'online' : 'offline',
        updatedAt: Number(value.updatedAt ?? 0),
      }
    }
    return { sessions: migratedSessions }
  }

  if (!parsed.sessions || typeof parsed.sessions !== 'object') {
    return { sessions: {} }
  }
  return parsed
}

function savePresence(state) {
  localStorage.setItem(PRESENCE_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(PRESENCE_UPDATED_EVENT))
}

function getOrCreatePresenceSessionId() {
  let sessionId = sessionStorage.getItem(PRESENCE_SESSION_KEY)
  if (sessionId) {
    return sessionId
  }
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    sessionId = crypto.randomUUID()
  } else {
    sessionId = `${Date.now()}-${Math.random().toString(16).slice(2)}`
  }
  sessionStorage.setItem(PRESENCE_SESSION_KEY, sessionId)
  return sessionId
}

function pruneStaleSessions(state) {
  const now = Date.now()
  for (const [sessionId, value] of Object.entries(state.sessions)) {
    if (!value || typeof value !== 'object') {
      delete state.sessions[sessionId]
      continue
    }
    const updatedAt = Number(value.updatedAt ?? 0)
    if (!updatedAt || now - updatedAt > ONLINE_WINDOW_MS * 4) {
      delete state.sessions[sessionId]
    }
  }
}

export function markUserOnline(userId) {
  if (!userId) return
  const state = loadPresence()
  const sessionId = getOrCreatePresenceSessionId()
  pruneStaleSessions(state)
  state.sessions[sessionId] = {
    userId: Number(userId),
    status: 'online',
    updatedAt: Date.now(),
  }
  savePresence(state)
}

export function markUserOffline(userId) {
  if (!userId) return
  const state = loadPresence()
  const sessionId = getOrCreatePresenceSessionId()
  pruneStaleSessions(state)
  delete state.sessions[sessionId]
  savePresence(state)
}

export function heartbeatUser(userId) {
  if (!userId) return
  const state = loadPresence()
  const sessionId = getOrCreatePresenceSessionId()
  pruneStaleSessions(state)
  const current = state.sessions[sessionId]
  if (!current || current.status !== 'online' || Number(current.userId) !== Number(userId)) {
    markUserOnline(userId)
    return
  }

  current.updatedAt = Date.now()
  savePresence(state)
}

export function getOnlineUserIds() {
  const state = loadPresence()
  pruneStaleSessions(state)
  const now = Date.now()
  const onlineIds = new Set()

  for (const value of Object.values(state.sessions)) {
    if (!value || typeof value !== 'object') continue
    if (value.status !== 'online') continue
    const userId = Number(value.userId)
    if (!userId) continue

    const updatedAt = Number(value.updatedAt ?? 0)
    if (now - updatedAt <= ONLINE_WINDOW_MS) {
      onlineIds.add(userId)
    }
  }

  return onlineIds
}

export function subscribePresenceUpdates(onUpdate) {
  window.addEventListener(PRESENCE_UPDATED_EVENT, onUpdate)
  const handleStorage = (event) => {
    if (event.key === PRESENCE_KEY) {
      onUpdate()
    }
  }
  window.addEventListener('storage', handleStorage)
  return () => {
    window.removeEventListener(PRESENCE_UPDATED_EVENT, onUpdate)
    window.removeEventListener('storage', handleStorage)
  }
}

