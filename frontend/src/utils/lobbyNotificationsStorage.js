const LOBBY_NOTIFICATIONS_KEY = 'sportlink_lobby_notifications_v1'
const LOBBY_NOTIFICATIONS_UPDATED_EVENT = 'sportlink:lobby-notifications-updated'

function parseSafe(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

function loadState() {
  const raw = localStorage.getItem(LOBBY_NOTIFICATIONS_KEY)
  const parsed = raw ? parseSafe(raw) : null
  if (!parsed || typeof parsed !== 'object') {
    return { joined: [], dismissedReminders: [] }
  }
  return {
    joined: Array.isArray(parsed.joined) ? parsed.joined : [],
    dismissedReminders: Array.isArray(parsed.dismissedReminders) ? parsed.dismissedReminders : [],
  }
}

function saveState(state) {
  localStorage.setItem(LOBBY_NOTIFICATIONS_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(LOBBY_NOTIFICATIONS_UPDATED_EVENT))
}

export function recordLobbyJoinedNotification({ userId, lobby }) {
  if (!userId || !lobby?.id) {
    return
  }

  const state = loadState()
  const lobbyId = String(lobby.id)
  const existing = state.joined.find(
    (item) => String(item.userId) === String(userId) && String(item.lobbyId) === lobbyId && !item.read,
  )
  if (existing) {
    return
  }

  state.joined.unshift({
    id: `joined:${userId}:${lobbyId}:${Date.now()}`,
    userId,
    lobbyId: lobby.id,
    sport: lobby.sport ?? '',
    location: lobby.location ?? '',
    locationLat: lobby.locationLat ?? null,
    locationLon: lobby.locationLon ?? null,
    dateTime: lobby.dateTime ?? '',
    read: false,
    createdAt: new Date().toISOString(),
  })

  state.joined = state.joined.slice(0, 40)
  saveState(state)
}

export function markLobbyNotificationRead({ notificationId, userId }) {
  if (!notificationId || !userId) {
    return
  }

  const state = loadState()
  let changed = false
  for (const item of state.joined) {
    if (item.id === notificationId && String(item.userId) === String(userId)) {
      item.read = true
      changed = true
    }
  }
  if (changed) {
    saveState(state)
  }
}

export function dismissLobbyReminder({ reminderKey, userId }) {
  if (!reminderKey || !userId) {
    return
  }

  const state = loadState()
  const entry = `${userId}:${reminderKey}`
  if (state.dismissedReminders.includes(entry)) {
    return
  }
  state.dismissedReminders.push(entry)
  state.dismissedReminders = state.dismissedReminders.slice(-120)
  saveState(state)
}

export function clearLobbyNotificationsForLobby({ userId, lobbyId }) {
  if (!userId || !lobbyId) {
    return
  }

  const state = loadState()
  const lobbyKey = String(lobbyId)
  const nextJoined = state.joined.filter(
    (item) => !(String(item.userId) === String(userId) && String(item.lobbyId) === lobbyKey),
  )
  const nextDismissed = state.dismissedReminders.filter((entry) => {
    if (!entry.startsWith(`${userId}:`)) {
      return true
    }
    const reminderKey = entry.slice(`${userId}:`.length)
    return !reminderKey.includes(`:${lobbyKey}:`)
  })

  if (nextJoined.length !== state.joined.length || nextDismissed.length !== state.dismissedReminders.length) {
    state.joined = nextJoined
    state.dismissedReminders = nextDismissed
    saveState(state)
  }
}

export function pruneLobbyNotifications({ userId, activeLobbies = [] }) {
  if (!userId) {
    return
  }

  const activeIds = new Set((activeLobbies ?? []).map((lobby) => String(lobby.id)))
  const state = loadState()
  const nextJoined = state.joined.filter((item) => {
    if (String(item.userId) !== String(userId)) {
      return true
    }
    return activeIds.has(String(item.lobbyId))
  })

  if (nextJoined.length !== state.joined.length) {
    state.joined = nextJoined
    saveState(state)
  }
}

export function getLobbyNotificationsState(userId) {
  if (!userId) {
    return { joined: [], dismissedReminders: [] }
  }
  const state = loadState()
  return {
    joined: state.joined.filter((item) => String(item.userId) === String(userId)),
    dismissedReminders: state.dismissedReminders
      .filter((entry) => entry.startsWith(`${userId}:`))
      .map((entry) => entry.slice(`${userId}:`.length)),
  }
}

export function countUnreadLobbyNotifications({ userId, activeLobbies = [] }) {
  const feed = buildLobbyNotificationFeed({ userId, activeLobbies })
  return feed.filter((item) => item.isUnread).length
}

export function subscribeLobbyNotificationsUpdates(onUpdate) {
  const handleCustom = () => onUpdate()
  const handleStorage = (event) => {
    if (event.key === LOBBY_NOTIFICATIONS_KEY) {
      onUpdate()
    }
  }

  window.addEventListener(LOBBY_NOTIFICATIONS_UPDATED_EVENT, handleCustom)
  window.addEventListener('storage', handleStorage)
  return () => {
    window.removeEventListener(LOBBY_NOTIFICATIONS_UPDATED_EVENT, handleCustom)
    window.removeEventListener('storage', handleStorage)
  }
}

export function buildLobbyNotificationFeed({ userId, activeLobbies = [], now = new Date() }) {
  if (!userId) {
    return []
  }

  const { joined, dismissedReminders } = getLobbyNotificationsState(userId)
  const dismissed = new Set(dismissedReminders)
  const feed = []

  for (const item of joined) {
    const lobbyStillActive = (activeLobbies ?? []).some((lobby) => String(lobby.id) === String(item.lobbyId))
    if (!lobbyStillActive) {
      continue
    }

    feed.push({
      id: item.id,
      type: 'joined',
      lobbyId: item.lobbyId,
      sport: item.sport,
      location: item.location,
      locationLat: item.locationLat,
      locationLon: item.locationLon,
      dateTime: item.dateTime,
      createdAt: item.createdAt,
      read: Boolean(item.read),
      isUnread: !item.read,
      priority: 2,
      sortAt: new Date(item.createdAt).getTime(),
    })
  }

  const participatingLobbies = (activeLobbies ?? []).filter((lobby) => {
    const participantIds = Array.isArray(lobby?.participantIds) ? lobby.participantIds : []
    const isParticipant = participantIds.some((id) => String(id) === String(userId))
    if (!isParticipant) {
      return false
    }
    const start = new Date(lobby.dateTime)
    return !Number.isNaN(start.getTime()) && start.getTime() > now.getTime()
  })

  for (const lobby of participatingLobbies) {
    const start = new Date(lobby.dateTime)
    const diffMs = start.getTime() - now.getTime()
    const dateKey = formatDateKey(start)
    const soonKey = `soon:${lobby.id}:${dateKey}`
    const todayKey = `today:${lobby.id}:${dateKey}`
    const isSoon = diffMs > 0 && diffMs < 60 * 60 * 1000
    const isToday = isSameLocalDay(start, now)

    if (isSoon && !dismissed.has(soonKey)) {
      feed.push({
        id: soonKey,
        type: 'soon_reminder',
        lobbyId: lobby.id,
        sport: lobby.sport,
        location: lobby.location,
        locationLat: lobby.locationLat,
        locationLon: lobby.locationLon,
        dateTime: lobby.dateTime,
        read: false,
        isUnread: true,
        priority: 0,
        sortAt: start.getTime(),
      })
      continue
    }

    if (isToday && !dismissed.has(todayKey)) {
      feed.push({
        id: todayKey,
        type: 'today_reminder',
        lobbyId: lobby.id,
        sport: lobby.sport,
        location: lobby.location,
        locationLat: lobby.locationLat,
        locationLon: lobby.locationLon,
        dateTime: lobby.dateTime,
        read: false,
        isUnread: true,
        priority: 1,
        sortAt: start.getTime(),
      })
    }
  }

  return feed.sort((left, right) => {
    if (left.priority !== right.priority) {
      return left.priority - right.priority
    }
    if (left.sortAt !== right.sortAt) {
      return left.sortAt - right.sortAt
    }
    return String(right.id).localeCompare(String(left.id))
  })
}

function isSameLocalDay(left, right) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  )
}

function formatDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function buildGoogleMapsLocationUrl(location, lat, lon, sport) {
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`
  }
  const query = `${location || ''} ${sport || ''}`.trim()
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
