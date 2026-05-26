const KNOWN_USERS_KEY = 'sportlink_known_users_v1'
const KNOWN_USERS_UPDATED_EVENT = 'sportlink:known-users-updated'

function parseSafe(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

function loadState() {
  const raw = localStorage.getItem(KNOWN_USERS_KEY)
  const parsed = raw ? parseSafe(raw) : null
  if (!parsed || typeof parsed !== 'object' || !parsed.users || typeof parsed.users !== 'object') {
    return { users: {} }
  }
  return parsed
}

function saveState(state) {
  localStorage.setItem(KNOWN_USERS_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(KNOWN_USERS_UPDATED_EVENT))
}

export function rememberKnownUsers(users) {
  if (!Array.isArray(users) || users.length === 0) {
    return
  }

  const state = loadState()
  let changed = false

  for (const u of users) {
    if (!u || !u.username) continue
    const id = u.id ?? u.userId ?? null
    if (!id) continue

    const key = String(id)
    const current = state.users[key]
    if (!current || current.username !== u.username) {
      state.users[key] = { id, username: u.username }
      changed = true
    }
  }

  if (changed) {
    saveState(state)
  }
}

export function listKnownUsers() {
  const state = loadState()
  return Object.values(state.users)
}

export function subscribeKnownUsersUpdates(onUpdate) {
  const handleCustom = () => onUpdate()
  const handleStorage = (event) => {
    if (event.key === KNOWN_USERS_KEY) {
      onUpdate()
    }
  }

  window.addEventListener(KNOWN_USERS_UPDATED_EVENT, handleCustom)
  window.addEventListener('storage', handleStorage)

  return () => {
    window.removeEventListener(KNOWN_USERS_UPDATED_EVENT, handleCustom)
    window.removeEventListener('storage', handleStorage)
  }
}

