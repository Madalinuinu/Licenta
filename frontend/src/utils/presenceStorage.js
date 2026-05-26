const PRESENCE_KEY = 'sportlink_presence_v1'
const PRESENCE_UPDATED_EVENT = 'sportlink:presence-updated'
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
  if (!parsed || typeof parsed !== 'object' || !parsed.users || typeof parsed.users !== 'object') {
    return { users: {} }
  }
  return parsed
}

function savePresence(state) {
  localStorage.setItem(PRESENCE_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(PRESENCE_UPDATED_EVENT))
}

export function markUserOnline(userId) {
  if (!userId) return
  const state = loadPresence()
  state.users[String(userId)] = {
    status: 'online',
    updatedAt: Date.now(),
  }
  savePresence(state)
}

export function markUserOffline(userId) {
  if (!userId) return
  const state = loadPresence()
  state.users[String(userId)] = {
    status: 'offline',
    updatedAt: Date.now(),
  }
  savePresence(state)
}

export function heartbeatUser(userId) {
  if (!userId) return
  const state = loadPresence()
  const current = state.users[String(userId)]
  if (!current || current.status !== 'online') {
    markUserOnline(userId)
    return
  }

  current.updatedAt = Date.now()
  savePresence(state)
}

export function getOnlineUserIds() {
  const state = loadPresence()
  const now = Date.now()
  const onlineIds = new Set()

  for (const [id, value] of Object.entries(state.users)) {
    if (!value || typeof value !== 'object') continue
    if (value.status !== 'online') continue

    const updatedAt = Number(value.updatedAt ?? 0)
    if (now - updatedAt <= ONLINE_WINDOW_MS) {
      onlineIds.add(Number(id))
    }
  }

  return onlineIds
}

export function subscribePresenceUpdates(onUpdate) {
  window.addEventListener(PRESENCE_UPDATED_EVENT, onUpdate)
  return () => window.removeEventListener(PRESENCE_UPDATED_EVENT, onUpdate)
}

