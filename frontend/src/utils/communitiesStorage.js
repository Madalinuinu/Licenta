const STORAGE_KEY = 'sportlink_communities_state_v1'
const COMMUNITIES_UPDATED_EVENT = 'sportlink:communities-updated'
const POLL_AUTO_EXPIRE_MS = 24 * 60 * 60 * 1000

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

const COMMUNITY_PERMISSION_KEYS = {
  CREATE_POLLS: 'create-polls',
  ADD_PEOPLE: 'add-people',
  EDIT_DESCRIPTION: 'edit-description',
  KICK_PEOPLE: 'kick-people',
}

const BASIC_MEMBER_CUSTOM_ROLE_ID = 'role:member-basic'
const BASIC_MEMBER_CUSTOM_ROLE = {
  id: BASIC_MEMBER_CUSTOM_ROLE_ID,
  name: 'Member',
  color: '#8b95a4',
  permissions: [],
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
    return { communities: [], invites: [], joinRequests: [] }
  }
  const state = {
    communities: Array.isArray(parsed.communities) ? parsed.communities : [],
    invites: Array.isArray(parsed.invites) ? parsed.invites : [],
    joinRequests: Array.isArray(parsed.joinRequests) ? parsed.joinRequests : [],
  }
  normalizeCommunityMemberDefaultRole(state)
  pruneInactivePollsFromState(state)
  return state
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  window.dispatchEvent(new CustomEvent(COMMUNITIES_UPDATED_EVENT))
}

const MAX_COMMUNITY_PICTURE_LENGTH = 700_000

function validateCommunityPicture(pictureUrl) {
  if (!pictureUrl) {
    return null
  }
  if (typeof pictureUrl !== 'string') {
    throw new Error('Community picture must be an image.')
  }
  if (pictureUrl.length > MAX_COMMUNITY_PICTURE_LENGTH) {
    throw new Error('Community picture is too large.')
  }
  const normalized = pictureUrl.toLowerCase()
  if (
    !normalized.startsWith('data:image/jpeg;base64,') &&
    !normalized.startsWith('data:image/png;base64,') &&
    !normalized.startsWith('data:image/webp;base64,')
  ) {
    throw new Error('Community picture must be a JPG, PNG or WebP image.')
  }
  return pictureUrl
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
  customRoles = [],
  pictureUrl = null,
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
  assertValidCustomRoles(customRoles)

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
    pictureUrl: validateCommunityPicture(pictureUrl),
    joinPolicy:
      joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY
        ? COMMUNITY_JOIN_POLICIES.INVITE_ONLY
        : COMMUNITY_JOIN_POLICIES.OPEN,
    createdBy: ownerId,
    createdAt: nowIso,
    updatedAt: nowIso,
    customRoles: sanitizeCustomRoles(customRoles),
    members: [
      {
        userId: ownerId,
        username: ownerUsername,
        role: COMMUNITY_ROLES.OWNER,
        customRoleId: null,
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
  customRoles = [],
  pictureUrl,
}) {
  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const actor = findMember(community, actorId)
  if (!canManageCommunitySettings(community, actor)) {
    throw new Error('You are not allowed to change community settings.')
  }

  const nextName = name?.trim()
  if (!nextName) {
    throw new Error('Community name is required.')
  }
  if (!Array.isArray(sports) || sports.length === 0) {
    throw new Error('Select at least one sport.')
  }
  assertValidCustomRoles(customRoles)

  const duplicate = state.communities.some(
    (item) => item.id !== communityId && item.name.toLowerCase() === nextName.toLowerCase(),
  )
  if (duplicate) {
    throw new Error('A community with this name already exists.')
  }

  community.name = nextName
  community.description = (description || '').trim()
  community.sports = uniqueNonEmptyStrings(sports)
  if (pictureUrl !== undefined) {
    community.pictureUrl = validateCommunityPicture(pictureUrl)
  }
  community.joinPolicy =
    joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY
      ? COMMUNITY_JOIN_POLICIES.INVITE_ONLY
      : COMMUNITY_JOIN_POLICIES.OPEN
  community.customRoles = sanitizeCustomRoles(customRoles)
  const validRoleIds = new Set((community.customRoles || []).map((role) => role.id))
  community.members = (community.members || []).map((member) => ({
    ...member,
    customRoleId:
      member.role === COMMUNITY_ROLES.OWNER
        ? null
        : validRoleIds.has(member.customRoleId) || member.customRoleId === BASIC_MEMBER_CUSTOM_ROLE_ID
          ? member.customRoleId
          : BASIC_MEMBER_CUSTOM_ROLE_ID,
  }))
  community.updatedAt = new Date().toISOString()

  saveState(state)
  return community
}

export function deleteCommunity({ communityId, actorId }) {
  if (!communityId || !actorId) {
    return
  }

  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }

  const actor = findMember(community, actorId)
  if (!actor || actor.role !== COMMUNITY_ROLES.OWNER) {
    throw new Error('Only the community owner can delete this community.')
  }

  state.communities = state.communities.filter((item) => item.id !== communityId)
  state.invites = state.invites.filter((invite) => invite.communityId !== communityId)
  state.joinRequests = state.joinRequests.filter((request) => request.communityId !== communityId)
  saveState(state)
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
  if (!canInviteMembers(community, senderMember)) {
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

export function requestToJoinCommunity({ communityId, requesterId, requesterUsername }) {
  if (!communityId || !requesterId || !requesterUsername) {
    return
  }

  const state = loadState()
  const community = state.communities.find((item) => item.id === communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  if (community.joinPolicy !== COMMUNITY_JOIN_POLICIES.INVITE_ONLY) {
    throw new Error('Only invite-only communities require join requests.')
  }
  if (findMember(community, requesterId)) {
    throw new Error('You are already a member of this community.')
  }

  const owner = (community.members || []).find((member) => member.role === COMMUNITY_ROLES.OWNER)
  if (!owner?.userId) {
    throw new Error('Community owner not found.')
  }
  if (String(owner.userId) === String(requesterId)) {
    throw new Error('Owner is already part of the community.')
  }

  const pendingInvite = state.invites.some(
    (invite) =>
      invite.communityId === communityId &&
      String(invite.receiverId) === String(requesterId) &&
      invite.status === 'pending',
  )
  if (pendingInvite) {
    throw new Error('You already have a pending invite for this community.')
  }

  const duplicatePendingRequest = state.joinRequests.some(
    (request) =>
      request.communityId === communityId &&
      String(request.requesterId) === String(requesterId) &&
      request.status === 'pending',
  )
  if (duplicatePendingRequest) {
    throw new Error('Join request already sent.')
  }

  state.joinRequests.push({
    id: `community-join-request:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
    communityId,
    communityName: community.name,
    hostId: owner.userId,
    hostUsername: owner.username || 'Host',
    requesterId,
    requesterUsername,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: null,
  })
  saveState(state)
}

export function getPendingCommunityInvites(userId) {
  if (!userId) {
    return []
  }
  const state = loadState()
  return state.invites
    .filter((invite) => String(invite.receiverId) === String(userId) && invite.status === 'pending')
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

export function getPendingCommunityJoinRequests(hostUserId) {
  if (!hostUserId) {
    return []
  }
  const state = loadState()
  return state.joinRequests
    .filter((request) => String(request.hostId) === String(hostUserId) && request.status === 'pending')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export function getPendingCommunityJoinRequestsForCommunity(communityId) {
  if (!communityId) {
    return []
  }
  const state = loadState()
  return state.joinRequests
    .filter((request) => request.communityId === communityId && request.status === 'pending')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export function getMyPendingCommunityJoinRequests(requesterId) {
  if (!requesterId) {
    return []
  }
  const state = loadState()
  return state.joinRequests
    .filter((request) => String(request.requesterId) === String(requesterId) && request.status === 'pending')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export function respondToCommunityJoinRequest({ requestId, hostUserId, accept }) {
  const state = loadState()
  const request = state.joinRequests.find(
    (item) => item.id === requestId && String(item.hostId) === String(hostUserId),
  )
  if (!request) {
    throw new Error('Join request not found.')
  }
  if (request.status !== 'pending') {
    return
  }

  const community = state.communities.find((item) => item.id === request.communityId)
  if (!community) {
    throw new Error('Community not found.')
  }
  const hostMember = findMember(community, hostUserId)
  if (!hostMember || hostMember.role !== COMMUNITY_ROLES.OWNER) {
    throw new Error('Only the community owner can manage join requests.')
  }

  request.status = accept ? 'accepted' : 'declined'
  request.updatedAt = new Date().toISOString()

  if (accept) {
    ensureMember(community, {
      userId: request.requesterId,
      username: request.requesterUsername || 'Player',
      role: COMMUNITY_ROLES.MEMBER,
    })
    community.updatedAt = new Date().toISOString()
  }

  saveState(state)
}

export function kickCommunityMember({ communityId, actorId, targetUserId }) {
  if (!communityId || !actorId || !targetUserId) {
    return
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
  if (!canKickCommunityMember(community, actor, target)) {
    throw new Error('You are not allowed to kick this member.')
  }

  community.members = community.members.filter((item) => item.userId !== targetUserId)
  state.invites = state.invites.filter((invite) => {
    if (invite.communityId !== communityId) {
      return true
    }
    if (invite.status !== 'pending') {
      return true
    }
    return invite.receiverId !== targetUserId
  })
  community.updatedAt = new Date().toISOString()
  saveState(state)
}

export function updateCommunityMemberCustomRole({ communityId, actorId, targetUserId, customRoleId }) {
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
  if (actor.role !== COMMUNITY_ROLES.OWNER) {
    throw new Error('Only the community owner can assign custom roles.')
  }
  if (target.role === COMMUNITY_ROLES.OWNER) {
    throw new Error('Owner custom role cannot be changed.')
  }
  if (customRoleId) {
    const targetRole = getCommunityCustomRole(community, customRoleId)
    if (!targetRole) {
      throw new Error('Selected custom role does not exist.')
    }
  }

  target.customRoleId = customRoleId || BASIC_MEMBER_CUSTOM_ROLE_ID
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
  if (!canCreatePoll(community, actor)) {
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
  const poll = (community.polls || []).find((item) => item.id === pollId)
  if (!poll) {
    throw new Error('Poll not found.')
  }
  if (!canCloseCommunityPoll(poll, actorId, community, actor)) {
    throw new Error('You are not allowed to close this poll.')
  }
  community.polls = (community.polls || []).filter((item) => item.id !== poll.id)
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
  COMMUNITY_PERMISSION_KEYS,
  BASIC_MEMBER_CUSTOM_ROLE_ID,
  canCloseCommunityPoll,
  canCreatePoll,
  canInviteMembers,
  canKickMembers,
  canKickCommunityMember,
  canManageCommunitySettings,
  canManageMemberRole,
  getCommunityCustomRole,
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
    customRoleId: role === COMMUNITY_ROLES.OWNER ? null : BASIC_MEMBER_CUSTOM_ROLE_ID,
    joinedAt: new Date().toISOString(),
  }
  community.members = [...(community.members || []), member]
  return member
}

function findMember(community, userId) {
  if (!userId) {
    return null
  }
  return (community.members || []).find((member) => String(member.userId) === String(userId)) ?? null
}

function canManageCommunitySettings(community, member) {
  return memberHasPermission(community, member, COMMUNITY_PERMISSION_KEYS.EDIT_DESCRIPTION)
}

function canInviteMembers(community, member) {
  return memberHasPermission(community, member, COMMUNITY_PERMISSION_KEYS.ADD_PEOPLE)
}

function canCreatePoll(community, member) {
  return memberHasPermission(community, member, COMMUNITY_PERMISSION_KEYS.CREATE_POLLS)
}

function canKickMembers(community, member) {
  return memberHasPermission(community, member, COMMUNITY_PERMISSION_KEYS.KICK_PEOPLE)
}

function isBasicCommunityMember(community, member) {
  if (!member || member.role === COMMUNITY_ROLES.OWNER) {
    return false
  }
  return (member.customRoleId || BASIC_MEMBER_CUSTOM_ROLE_ID) === BASIC_MEMBER_CUSTOM_ROLE_ID
}

function customRoleHasPermissions(customRole) {
  return (customRole?.permissions || []).length > 0
}

function isKickableByNonOwner(community, target) {
  if (!target || target.role === COMMUNITY_ROLES.OWNER) {
    return false
  }
  if (isBasicCommunityMember(community, target)) {
    return true
  }
  const customRole = getCommunityCustomRole(community, target.customRoleId)
  if (!customRole || customRole.id === BASIC_MEMBER_CUSTOM_ROLE_ID) {
    return true
  }
  return !customRoleHasPermissions(customRole)
}

function canKickCommunityMember(community, actor, target) {
  if (!community || !actor || !target) {
    return false
  }
  if (String(actor.userId) === String(target.userId)) {
    return false
  }
  if (target.role === COMMUNITY_ROLES.OWNER) {
    return false
  }
  if (actor.role === COMMUNITY_ROLES.OWNER) {
    return true
  }
  if (!canKickMembers(community, actor)) {
    return false
  }
  return isKickableByNonOwner(community, target)
}

function canCloseCommunityPoll(poll, actorId, community, member) {
  if (!poll || !actorId) {
    return false
  }
  return String(poll.createdBy) === String(actorId) || canCreatePoll(community, member)
}

function canManageMemberRole(actorRole, targetRole, nextRole) {
  void targetRole
  void nextRole
  return actorRole === COMMUNITY_ROLES.OWNER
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

function pruneInactivePollsFromState(state) {
  const nowMs = Date.now()
  for (const community of state.communities || []) {
    const polls = Array.isArray(community.polls) ? community.polls : []
    community.polls = polls.filter((poll) => isCommunityPollActive(poll, nowMs))
  }
}

function isCommunityPollActive(poll, nowMs) {
  if (!poll || poll.closedAt) {
    return false
  }
  const createdAtMs = Date.parse(poll.createdAt || '')
  if (!Number.isFinite(createdAtMs)) {
    return true
  }
  return nowMs - createdAtMs < POLL_AUTO_EXPIRE_MS
}

function memberHasPermission(community, member, permissionKey) {
  if (!community || !member?.role) {
    return false
  }
  if (member.role === COMMUNITY_ROLES.OWNER) {
    return true
  }
  const customRole = getCommunityCustomRole(community, member.customRoleId)
  return Boolean(customRole?.permissions?.includes(permissionKey))
}

function getCommunityCustomRole(community, customRoleId) {
  if (!community || !customRoleId) {
    return null
  }
  if (customRoleId === BASIC_MEMBER_CUSTOM_ROLE_ID) {
    return BASIC_MEMBER_CUSTOM_ROLE
  }
  return (community.customRoles || []).find((role) => role.id === customRoleId) ?? null
}

function sanitizeCustomRoles(roles) {
  const result = []
  const seenNames = new Set()
  for (const role of Array.isArray(roles) ? roles : []) {
    const name = String(role?.name || '').trim()
    if (!name) {
      continue
    }
    const normalizedName = name.toLowerCase()
    if (seenNames.has(normalizedName)) {
      continue
    }
    seenNames.add(normalizedName)
    const permissions = uniqueNonEmptyStrings(role?.permissions || []).filter((permission) =>
      Object.values(COMMUNITY_PERMISSION_KEYS).includes(permission),
    )
    result.push({
      id: role?.id ? String(role.id) : `community-role:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
      name,
      color: normalizeRoleColor(role?.color),
      permissions,
    })
  }
  return result
}

function assertValidCustomRoles(roles) {
  const hasEmptyName = (Array.isArray(roles) ? roles : []).some((role) => !String(role?.name || '').trim())
  if (hasEmptyName) {
    throw new Error('Each custom role needs a name, or remove empty role rows.')
  }
}

function normalizeCommunityMemberDefaultRole(state) {
  for (const community of state.communities || []) {
    community.members = (community.members || []).map((member) => {
      if (!member || member.role === COMMUNITY_ROLES.OWNER) {
        return { ...member, customRoleId: null }
      }
      return {
        ...member,
        customRoleId: member.customRoleId || BASIC_MEMBER_CUSTOM_ROLE_ID,
      }
    })
  }
}

function normalizeRoleColor(value) {
  const candidate = String(value || '').trim()
  return /^#[0-9a-fA-F]{6}$/.test(candidate) ? candidate : '#5a6472'
}
