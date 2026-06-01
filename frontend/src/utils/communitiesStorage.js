const STORAGE_KEY = 'sportlink_communities_state_v1'
const COMMUNITIES_UPDATED_EVENT = 'sportlink:communities-updated'

const COMMUNITY_ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  MODERATOR: 'moderator',
  MEMBER: 'member',
}

const ROLE_ORDER = {
  [COMMUNITY_ROLES.OWNER]: 4,
  [COMMUNITY_ROLES.ADMIN]: 3,
  [COMMUNITY_ROLES.MODERATOR]: 2,
  [COMMUNITY_ROLES.MEMBER]: 1,
}

const COMMUNITY_JOIN_POLICIES = {
  OPEN: 'open',
  INVITE_ONLY: 'invite-only',
}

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
    return { communities: [], invites: [] }
  }
  return {
    communities: Array.isArray(parsed.communities) ? parsed.communities : [],
    invites: Array.isArray(parsed.invites) ? parsed.invites : [],
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(COMMUNITIES_UPDATED_EVENT))
}

export function listCommunities() {
  return loadState().communities
}

export function createCommunity({
  ownerId,
  ownerUsername,
  name,
  description,
  sports = [],
  joinPolicy = COMMUNITY_JOIN_POLICIES.OPEN,
}) {
  if (!ownerId || !ownerUsername) {
    throw new Error('Invalid owner for community creation.')
  }
  if (!name?.trim()) {
    throw new Error('Community name is required.')
  }
  if (!Array.isArray(sports) || sports.length === 0) {
    throw new Error('Select at least one sport.')
  }

  const state = loadState()
  const normalizedName = name.trim()
  const duplicate = state.communities.some((community) => community.name.toLowerCase() === normalizedName.toLowerCase())
  if (duplicate) {
    throw new Error('A community with this name already exists.')
  }

  const nowIso = new Date().toISOString()
  const community = {
    id: `community:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    name: normalizedName,
    description: (description || '').trim(),
    sports: uniqueNonEmptyStrings(sports),
    joinPolicy:
      joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY
        ? COMMUNITY_JOIN_POLICIES.INVITE_ONLY
        : COMMUNITY_JOIN_POLICIES.OPEN,
    createdBy: ownerId,
    createdAt: nowIso,
    updatedAt: nowIso,
    members: [
      {
        userId: ownerId,
        username: ownerUsername,
        role: COMMUNITY_ROLES.OWNER,
        joinedAt: nowIso,
      },
    ],
    polls: [],
  }

  state.communities.push(community)
  saveState(state)
  return community
}

export function updateCommunitySettings({
  communityId,
  actorId,
  name,
  description,
  sports = [],
  joinPolicy,
}) {
  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const actor = findMember(community, actorId)
  if (!canManageCommunitySettings(actor?.role)) {
    throw new Error('You are not allowed to change community settings.')
  }

  const nextName = name?.trim()
  if (!nextName) {
    throw new Error('Community name is required.')
  }
  if (!Array.isArray(sports) || sports.length === 0) {
    throw new Error('Select at least one sport.')
  }

  const duplicate = state.communities.some(
    (item) => item.id !== communityId && item.name.toLowerCase() === nextName.toLowerCase(),
  )
  if (duplicate) {
    throw new Error('A community with this name already exists.')
  }

  community.name = nextName
  community.description = (description || '').trim()
  community.sports = uniqueNonEmptyStrings(sports)
  community.joinPolicy =
    joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY
      ? COMMUNITY_JOIN_POLICIES.INVITE_ONLY
      : COMMUNITY_JOIN_POLICIES.OPEN
  community.updatedAt = new Date().toISOString()

  saveState(state)
  return community
}

export function joinCommunity({ communityId, userId, username }) {
  if (!communityId || !userId || !username) {
    return
  }

  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  if (community.joinPolicy !== COMMUNITY_JOIN_POLICIES.OPEN) {
    throw new Error('This community is invite-only.')
  }

  ensureMember(community, { userId, username, role: COMMUNITY_ROLES.MEMBER })
  community.updatedAt = new Date().toISOString()
  saveState(state)
}

export function leaveCommunity({ communityId, userId }) {
  if (!communityId || !userId) {
    return
  }

  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const member = findMember(community, userId)
  if (!member) {
    return
  }
  if (member.role === COMMUNITY_ROLES.OWNER) {
    throw new Error('Owner cannot leave the community. Transfer ownership first (future update).')
  }

  community.members = community.members.filter((item) => item.userId !== userId)
  state.invites = state.invites.filter((invite) => {
    if (invite.communityId !== communityId) {
      return true
    }
    if (invite.status !== 'pending') {
      return true
    }
    return invite.receiverId !== userId
  })
  community.updatedAt = new Date().toISOString()
  saveState(state)
}

export function inviteToCommunity({
  communityId,
  senderId,
  senderUsername,
  receiverId,
  receiverUsername,
}) {
  if (!communityId || !senderId || !receiverId || senderId === receiverId) {
    return
  }

  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const senderMember = findMember(community, senderId)
  if (!canInviteMembers(senderMember?.role)) {
    throw new Error('You are not allowed to invite members.')
  }
  const alreadyMember = findMember(community, receiverId)
  if (alreadyMember) {
    throw new Error('This user is already in the community.')
  }

  const duplicatePending = state.invites.some(
    (invite) =>
      invite.communityId === communityId &&
      invite.receiverId === receiverId &&
      invite.status === 'pending',
  )
  if (duplicatePending) {
    throw new Error('Invite already sent to this user.')
  }

  state.invites.push({
    id: `community-invite:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    communityId,
    communityName: community.name,
    senderId,
    senderUsername,
    receiverId,
    receiverUsername,
    status: 'pending',
    createdAt: new Date().toISOString(),
  })
  saveState(state)
}

export function getPendingCommunityInvites(userId) {
  if (!userId) {
    return []
  }
  const state = loadState()
  return state.invites
    .filter((invite) => invite.receiverId === userId && invite.status === 'pending')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export function respondToCommunityInvite({ inviteId, receiverId, accept }) {
  const state = loadState()
  const invite = state.invites.find((item) => item.id === inviteId && item.receiverId === receiverId)
  if (!invite) {
    throw new Error('Invite not found.')
  }
  if (invite.status !== 'pending') {
    return
  }

  invite.status = accept ? 'accepted' : 'declined'
  invite.updatedAt = new Date().toISOString()

  if (accept) {
    const community = state.communities.find((item) => item.id === invite.communityId)
    if (community) {
      ensureMember(community, {
        userId: invite.receiverId,
        username: invite.receiverUsername || 'Player',
        role: COMMUNITY_ROLES.MEMBER,
      })
      community.updatedAt = new Date().toISOString()
    }
  }

  saveState(state)
}

export function updateCommunityMemberRole({ communityId, actorId, targetUserId, nextRole }) {
  const allowedRoles = Object.values(COMMUNITY_ROLES)
  if (!allowedRoles.includes(nextRole)) {
    throw new Error('Invalid role.')
  }

  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }

  const actor = findMember(community, actorId)
  const target = findMember(community, targetUserId)
  if (!actor || !target) {
    throw new Error('Member not found.')
  }
  if (!canManageMemberRole(actor.role, target.role, nextRole)) {
    throw new Error('You are not allowed to change this role.')
  }

  target.role = nextRole
  community.updatedAt = new Date().toISOString()
  saveState(state)
}

export function createCommunityPoll({ communityId, actorId, question, options, allowMultipleAnswers = false }) {
  const normalizedQuestion = (question || '').trim()
  const normalizedOptions = uniqueNonEmptyStrings(options || [])

  if (!normalizedQuestion) {
    throw new Error('Poll question is required.')
  }
  if (normalizedOptions.length < 2) {
    throw new Error('Poll needs at least 2 options.')
  }

  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const actor = findMember(community, actorId)
  if (!canCreatePoll(actor?.role)) {
    throw new Error('You are not allowed to create polls.')
  }

  community.polls.unshift({
    id: `community-poll:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    question: normalizedQuestion,
    allowMultipleAnswers: Boolean(allowMultipleAnswers),
    options: normalizedOptions.map((option) => ({
      id: `poll-opt:${Math.random().toString(36).slice(2, 7)}`,
      text: option,
      voterIds: [],
    })),
    createdBy: actorId,
    createdAt: new Date().toISOString(),
    closedAt: null,
  })
  community.updatedAt = new Date().toISOString()
  saveState(state)
}

export function voteCommunityPoll({ communityId, pollId, actorId, optionId }) {
  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const actor = findMember(community, actorId)
  if (!actor) {
    throw new Error('Only community members can vote.')
  }
  const poll = (community.polls || []).find((item) => item.id === pollId)
  if (!poll) {
    throw new Error('Poll not found.')
  }
  if (poll.closedAt) {
    throw new Error('This poll is closed.')
  }

  const selected = (poll.options || []).find((item) => item.id === optionId)
  if (!selected) {
    throw new Error('Option not found.')
  }

  if (poll.allowMultipleAnswers) {
    const currentVoterIds = new Set(selected.voterIds || [])
    if (currentVoterIds.has(actorId)) {
      currentVoterIds.delete(actorId)
    } else {
      currentVoterIds.add(actorId)
    }
    selected.voterIds = Array.from(currentVoterIds)
  } else {
    for (const option of poll.options ?? []) {
      option.voterIds = (option.voterIds || []).filter((id) => id !== actorId)
    }
    selected.voterIds = [...new Set([...(selected.voterIds || []), actorId])]
  }

  community.updatedAt = new Date().toISOString()
  saveState(state)
}

export function closeCommunityPoll({ communityId, pollId, actorId }) {
  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const actor = findMember(community, actorId)
  if (!canCreatePoll(actor?.role)) {
    throw new Error('You are not allowed to close polls.')
  }
  const poll = (community.polls || []).find((item) => item.id === pollId)
  if (!poll) {
    throw new Error('Poll not found.')
  }
  poll.closedAt = poll.closedAt || new Date().toISOString()
  community.updatedAt = new Date().toISOString()
  saveState(state)
}

export function subscribeCommunitiesUpdates(onUpdate) {
  const onCustom = () => onUpdate()
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY) {
      onUpdate()
    }
  }

  window.addEventListener(COMMUNITIES_UPDATED_EVENT, onCustom)
  window.addEventListener('storage', onStorage)

  return () => {
    window.removeEventListener(COMMUNITIES_UPDATED_EVENT, onCustom)
    window.removeEventListener('storage', onStorage)
  }
}

export {
  COMMUNITY_ROLES,
  COMMUNITY_JOIN_POLICIES,
  canCreatePoll,
  canInviteMembers,
  canManageCommunitySettings,
  canManageMemberRole,
}

function ensureMember(community, { userId, username, role }) {
  const existing = findMember(community, userId)
  if (existing) {
    return existing
  }
  const member = {
    userId,
    username,
    role: role || COMMUNITY_ROLES.MEMBER,
    joinedAt: new Date().toISOString(),
  }
  community.members = [...(community.members || []), member]
  return member
}

function findMember(community, userId) {
  return (community.members || []).find((member) => member.userId === userId) ?? null
}

function canManageCommunitySettings(role) {
  return role === COMMUNITY_ROLES.OWNER || role === COMMUNITY_ROLES.ADMIN
}

function canInviteMembers(role) {
  return (
    role === COMMUNITY_ROLES.OWNER ||
    role === COMMUNITY_ROLES.ADMIN ||
    role === COMMUNITY_ROLES.MODERATOR
  )
}

function canCreatePoll(role) {
  return (
    role === COMMUNITY_ROLES.OWNER ||
    role === COMMUNITY_ROLES.ADMIN ||
    role === COMMUNITY_ROLES.MODERATOR
  )
}

function canManageMemberRole(actorRole, targetRole, nextRole) {
  if (!actorRole || !targetRole) {
    return false
  }
  if (targetRole === COMMUNITY_ROLES.OWNER) {
    return false
  }
  if (nextRole === COMMUNITY_ROLES.OWNER) {
    return false
  }
  if (actorRole === COMMUNITY_ROLES.OWNER) {
    return true
  }
  if (actorRole === COMMUNITY_ROLES.ADMIN) {
    const targetWeight = ROLE_ORDER[targetRole] || 0
    const nextWeight = ROLE_ORDER[nextRole] || 0
    return targetWeight <= ROLE_ORDER[COMMUNITY_ROLES.MODERATOR] && nextWeight <= ROLE_ORDER[COMMUNITY_ROLES.MODERATOR]
  }
  return false
}

function uniqueNonEmptyStrings(items) {
  const seen = new Set()
  const result = []
  for (const value of items) {
    const normalized = String(value || '').trim()
    if (!normalized) {
      continue
    }
    const key = normalized.toLowerCase()
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    result.push(normalized)
  }
  return result
}
