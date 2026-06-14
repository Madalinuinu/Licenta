const STORAGE_KEY = 'sportlink_friend_state_v1'
const SOCIAL_UPDATED_EVENT = 'sportlink:social-updated'

function safeParse(json) {
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY)
  const parsed = raw ? safeParse(raw) : null
  if (!parsed || typeof parsed !== 'object') {
    return { requests: [], blocks: [] }
  }
  if (!Array.isArray(parsed.requests)) {
    return { requests: [], blocks: [] }
  }
  if (!Array.isArray(parsed.blocks)) {
    parsed.blocks = []
  }
  return parsed
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(SOCIAL_UPDATED_EVENT))
}

function normalizePair(a, b) {
  return a < b ? `${a}:${b}` : `${b}:${a}`
}

function getPendingRelationshipRequest(state, senderId, receiverId) {
  return (
    state.requests.find(
      (r) => r.senderId === senderId && r.receiverId === receiverId && r.status === 'pending',
    ) ?? null
  )
}

function isAcceptedFriend(state, userIdA, userIdB) {
  const pairKey = normalizePair(userIdA, userIdB)
  return state.requests.some((r) => {
    if (r.status !== 'accepted') return false
    return normalizePair(r.senderId, r.receiverId) === pairKey
  })
}

function isBlockedByUser(state, blockerId, blockedId) {
  return state.blocks.some(
    (entry) => entry.blockerId === blockerId && entry.blockedId === blockedId,
  )
}

function isEitherBlocked(state, userIdA, userIdB) {
  return (
    isBlockedByUser(state, userIdA, userIdB) ||
    isBlockedByUser(state, userIdB, userIdA)
  )
}

function clearRelationshipRequests(state, userIdA, userIdB) {
  let changed = false
  for (const request of state.requests) {
    const matchesPair =
      (request.senderId === userIdA && request.receiverId === userIdB) ||
      (request.senderId === userIdB && request.receiverId === userIdA)
    if (!matchesPair) {
      continue
    }
    if (request.status === 'pending' || request.status === 'accepted') {
      request.status = 'removed'
      request.updatedAt = new Date().toISOString()
      changed = true
    }
  }
  return changed
}

export function listFriends(userId) {
  const state = loadState()
  const friends = new Map()

  for (const r of state.requests) {
    if (r.status !== 'accepted') continue
    if (r.senderId === userId) {
      if (isEitherBlocked(state, userId, r.receiverId)) continue
      friends.set(r.receiverId, { friendId: r.receiverId, friendUsername: r.receiverUsername })
    } else if (r.receiverId === userId) {
      if (isEitherBlocked(state, userId, r.senderId)) continue
      friends.set(r.senderId, { friendId: r.senderId, friendUsername: r.senderUsername })
    }
  }

  return Array.from(friends.values())
}

export function listBlockedUsers(userId) {
  const state = loadState()
  return state.blocks
    .filter((entry) => entry.blockerId === userId)
    .map((entry) => ({
      blockedId: entry.blockedId,
      blockedUsername: entry.blockedUsername,
    }))
    .sort((a, b) => a.blockedUsername.localeCompare(b.blockedUsername))
}

export function isBlockedRelationship(userIdA, userIdB) {
  if (!userIdA || !userIdB) {
    return { blockedByMe: false, blockedByOther: false, isBlocked: false }
  }
  const state = loadState()
  const blockedByMe = isBlockedByUser(state, userIdA, userIdB)
  const blockedByOther = isBlockedByUser(state, userIdB, userIdA)
  return {
    blockedByMe,
    blockedByOther,
    isBlocked: blockedByMe || blockedByOther,
  }
}

export function getPendingIncomingRequests(userId) {
  const state = loadState()
  return state.requests.filter((r) => r.receiverId === userId && r.status === 'pending')
}

export function getPendingOutgoingRequests(userId) {
  const state = loadState()
  return state.requests.filter((r) => r.senderId === userId && r.status === 'pending')
}

export function areFriends(userIdA, userIdB) {
  if (!userIdA || !userIdB) return false
  return isAcceptedFriend(loadState(), userIdA, userIdB)
}

export function sendFriendRequest({ senderId, senderUsername, receiverId, receiverUsername }) {
  if (!senderId || !receiverId || senderId === receiverId) return

  const state = loadState()

  if (isEitherBlocked(state, senderId, receiverId)) {
    return
  }

  if (isAcceptedFriend(state, senderId, receiverId)) {
    return
  }

  const alreadyOutgoing = state.requests.some(
    (r) => r.senderId === senderId && r.receiverId === receiverId && r.status === 'pending',
  )
  const alreadyIncoming = state.requests.some(
    (r) => r.senderId === receiverId && r.receiverId === senderId && r.status === 'pending',
  )

  if (alreadyOutgoing || alreadyIncoming) return

  state.requests.push({
    id: `${Date.now()}:${senderId}->${receiverId}`,
    senderId,
    senderUsername,
    receiverId,
    receiverUsername,
    status: 'pending',
    createdAt: new Date().toISOString(),
  })

  saveState(state)
}

export function acceptFriendRequest({ senderId, receiverId }) {
  const state = loadState()
  let changed = false

  for (const r of state.requests) {
    if (r.senderId === senderId && r.receiverId === receiverId && r.status === 'pending') {
      r.status = 'accepted'
      r.updatedAt = new Date().toISOString()
      changed = true
    }
  }

  if (changed) saveState(state)
}

export function declineFriendRequest({ senderId, receiverId }) {
  const state = loadState()
  let changed = false

  for (const r of state.requests) {
    if (r.senderId === senderId && r.receiverId === receiverId && r.status === 'pending') {
      r.status = 'declined'
      r.updatedAt = new Date().toISOString()
      changed = true
    }
  }

  if (changed) saveState(state)
}

export function removeFriend({ userId, friendId }) {
  if (!userId || !friendId || userId === friendId) {
    return
  }

  const state = loadState()
  if (clearRelationshipRequests(state, userId, friendId)) {
    saveState(state)
  }
}

export function blockUser({ blockerId, blockerUsername, blockedId, blockedUsername }) {
  if (!blockerId || !blockedId || blockerId === blockedId) {
    return
  }

  const state = loadState()
  let changed = clearRelationshipRequests(state, blockerId, blockedId)

  if (!isBlockedByUser(state, blockerId, blockedId)) {
    state.blocks.push({
      id: `${Date.now()}:${blockerId}->${blockedId}`,
      blockerId,
      blockerUsername,
      blockedId,
      blockedUsername,
      createdAt: new Date().toISOString(),
    })
    changed = true
  }

  if (changed) {
    saveState(state)
  }
}

export function unblockUser({ blockerId, blockedId }) {
  if (!blockerId || !blockedId) {
    return
  }

  const state = loadState()
  const nextBlocks = state.blocks.filter(
    (entry) => !(entry.blockerId === blockerId && entry.blockedId === blockedId),
  )

  if (nextBlocks.length !== state.blocks.length) {
    state.blocks = nextBlocks
    saveState(state)
  }
}

export function getPendingRelationship({ currentUserId, otherUserId }) {
  const state = loadState()
  if (!currentUserId || !otherUserId) {
    return {
      isFriend: false,
      incomingPending: false,
      outgoingPending: false,
      blockedByMe: false,
      blockedByOther: false,
      isBlocked: false,
    }
  }

  const blockedByMe = isBlockedByUser(state, currentUserId, otherUserId)
  const blockedByOther = isBlockedByUser(state, otherUserId, currentUserId)
  const isBlocked = blockedByMe || blockedByOther

  if (isBlocked) {
    return {
      isFriend: false,
      incomingPending: false,
      outgoingPending: false,
      blockedByMe,
      blockedByOther,
      isBlocked,
    }
  }

  const isFriend = isAcceptedFriend(state, currentUserId, otherUserId)
  if (isFriend) {
    return {
      isFriend: true,
      incomingPending: false,
      outgoingPending: false,
      blockedByMe: false,
      blockedByOther: false,
      isBlocked: false,
    }
  }

  const incomingPending = getPendingRelationshipRequest(state, otherUserId, currentUserId) !== null
  const outgoingPending = getPendingRelationshipRequest(state, currentUserId, otherUserId) !== null

  return {
    isFriend: false,
    incomingPending,
    outgoingPending,
    blockedByMe: false,
    blockedByOther: false,
    isBlocked: false,
  }
}

export function subscribeSocialUpdates(onUpdate) {
  window.addEventListener(SOCIAL_UPDATED_EVENT, onUpdate)
  return () => window.removeEventListener(SOCIAL_UPDATED_EVENT, onUpdate)
}

