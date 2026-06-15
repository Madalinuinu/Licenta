import { useEffect, useMemo, useState } from 'react'
import CommunityAvatar from '../CommunityAvatar.jsx'
import LobbyCountdown from '../LobbyCountdown.jsx'
import { listFriends, subscribeSocialUpdates } from '../../utils/friendRequestsStorage.js'
import { listKnownUsers, subscribeKnownUsersUpdates } from '../../utils/knownUsersStorage.js'
import { classifyVenuePricingFromLocation, getVenuePricingLabel, VENUE_PRICING } from '../../utils/venuePricing.js'
import { buildSelectableEnglishSportLabels } from '../../utils/sportLabels.js'
import {
  canCreatePoll,
  canCloseCommunityPoll,
  canInviteMembers,
  canKickCommunityMember,
  canManageCommunitySettings,
  closeCommunityPoll,
  COMMUNITY_JOIN_POLICIES,
  COMMUNITY_PERMISSION_KEYS,
  COMMUNITY_ROLES,
  BASIC_MEMBER_CUSTOM_ROLE_ID,
  createCommunity,
  createCommunityPoll,
  deleteCommunity,
  getCommunityCustomRole,
  inviteToCommunity,
  joinCommunity,
  kickCommunityMember,
  leaveCommunity,
  listCommunities,
  getMyPendingCommunityJoinRequests,
  getPendingCommunityJoinRequests,
  getPendingCommunityJoinRequestsForCommunity,
  requestToJoinCommunity,
  respondToCommunityJoinRequest,
  subscribeCommunitiesUpdates,
  updateCommunityMemberCustomRole,
  updateCommunitySettings,
  voteCommunityPoll,
} from '../../utils/communitiesStorage.js'

const ROLE_LABELS = {
  [COMMUNITY_ROLES.OWNER]: 'Owner',
  [COMMUNITY_ROLES.MEMBER]: 'Member',
}

const PERMISSION_OPTIONS = [
  { key: COMMUNITY_PERMISSION_KEYS.CREATE_POLLS, label: 'Create polls' },
  { key: COMMUNITY_PERMISSION_KEYS.ADD_PEOPLE, label: 'Add new people' },
  { key: COMMUNITY_PERMISSION_KEYS.EDIT_DESCRIPTION, label: 'Edit description' },
  { key: COMMUNITY_PERMISSION_KEYS.KICK_PEOPLE, label: 'Kick people' },
]

const DEFAULT_ROLE_COLORS = ['#1f4fd6', '#8e44ad', '#16a085', '#e67e22', '#c0392b', '#2d98da']

const DEFAULT_POLL_FORM = {
  question: '',
  options: ['', ''],
  allowMultipleAnswers: false,
}

const EMPTY_CREATE_FORM = {
  name: '',
  description: '',
  joinPolicy: COMMUNITY_JOIN_POLICIES.OPEN,
  sports: [],
  customRoles: [],
  pictureUrl: null,
}

function normalizeCustomRoles(roles) {
  return (roles || [])
    .map((role) => ({
      id: String(role.id || ''),
      name: String(role.name || '').trim(),
      color: role.color || '#1f4fd6',
      permissions: [...(role.permissions || [])].sort(),
    }))
    .sort((a, b) => a.id.localeCompare(b.id))
}

function getCommunityFormBaseline(community) {
  return {
    name: community.name || '',
    description: community.description || '',
    joinPolicy: community.joinPolicy || COMMUNITY_JOIN_POLICIES.OPEN,
    sports: [...(community.sports || [])].sort(),
    customRoles: community.customRoles || [],
    pictureUrl: community.pictureUrl ?? null,
  }
}

function areCommunityFormsEqual(left, right) {
  return (
    String(left.name || '').trim() === String(right.name || '').trim() &&
    String(left.description || '').trim() === String(right.description || '').trim() &&
    left.joinPolicy === right.joinPolicy &&
    left.pictureUrl === right.pictureUrl &&
    JSON.stringify([...(left.sports || [])].sort()) === JSON.stringify([...(right.sports || [])].sort()) &&
    JSON.stringify(normalizeCustomRoles(left.customRoles)) ===
      JSON.stringify(normalizeCustomRoles(right.customRoles))
  )
}

function isCreateFormDirty(form, inviteFriendIds) {
  return (
    String(form.name || '').trim() !== '' ||
    String(form.description || '').trim() !== '' ||
    (form.sports || []).length > 0 ||
    (form.customRoles || []).length > 0 ||
    form.pictureUrl != null ||
    (inviteFriendIds || []).length > 0 ||
    form.joinPolicy !== COMMUNITY_JOIN_POLICIES.OPEN
  )
}

function isEditFormDirty(community, editForms) {
  const edited = editForms[community.id]
  if (!edited) {
    return false
  }
  return !areCommunityFormsEqual(getCommunityFormBaseline(community), edited)
}

export default function CommunitiesPanel({
  user,
  availableSports = [],
  activeLobbies = [],
  onOpenLobby,
  onJoinLobby,
  onLeaveLobby,
}) {
  const [refreshTick, setRefreshTick] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [expandedCommunityId, setExpandedCommunityId] = useState('')
  const [settingsCommunityId, setSettingsCommunityId] = useState('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isInviteFriendsModalOpen, setIsInviteFriendsModalOpen] = useState(false)
  const [isCreateInviteModalOpen, setIsCreateInviteModalOpen] = useState(false)
  const [createInviteFriendIds, setCreateInviteFriendIds] = useState([])
  const [isMembersOpen, setIsMembersOpen] = useState(false)
  const [isPollComposerOpenByCommunity, setIsPollComposerOpenByCommunity] = useState({})
  const [sentFriendInvitesByCommunity, setSentFriendInvitesByCommunity] = useState({})

  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM)
  const [unsavedPrompt, setUnsavedPrompt] = useState(null)
  const [leaveConfirmCommunity, setLeaveConfirmCommunity] = useState(null)

  const [editForms, setEditForms] = useState({})
  const [pollForms, setPollForms] = useState({})

  useEffect(() => {
    const unsubCommunities = subscribeCommunitiesUpdates(() => setRefreshTick((value) => value + 1))
    const unsubKnownUsers = subscribeKnownUsersUpdates(() => setRefreshTick((value) => value + 1))
    const unsubSocial = subscribeSocialUpdates(() => setRefreshTick((value) => value + 1))
    return () => {
      unsubCommunities()
      unsubKnownUsers()
      unsubSocial()
    }
  }, [])

  useEffect(() => {
    if (!status && !error) {
      return
    }
    const timeoutId = window.setTimeout(() => {
      setStatus('')
      setError('')
    }, 3500)
    return () => window.clearTimeout(timeoutId)
  }, [status, error])

  useEffect(() => {
    setIsMembersOpen(false)
  }, [expandedCommunityId])

  const allSports = useMemo(
    () => buildSelectableEnglishSportLabels(availableSports),
    [availableSports],
  )

  const allCommunities = useMemo(() => {
    const all = listCommunities()
    return all.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
  }, [refreshTick])

  const communities = useMemo(() => {
    const term = search.trim().toLowerCase()
    const filtered = term
      ? allCommunities.filter((community) => {
          const inName = community.name.toLowerCase().includes(term)
          const inDescription = (community.description || '').toLowerCase().includes(term)
          const inSports = (community.sports || []).some((sport) => sport.toLowerCase().includes(term))
          return inName || inDescription || inSports
        })
      : allCommunities

    return filtered
  }, [allCommunities, search])

  const myPendingJoinRequestIds = useMemo(() => {
    if (!user?.userId) {
      return new Set()
    }
    return new Set(getMyPendingCommunityJoinRequests(user.userId).map((request) => request.communityId))
  }, [refreshTick, user?.userId])

  const pendingJoinRequestsByCommunityId = useMemo(() => {
    if (!user?.userId) {
      return new Map()
    }
    const grouped = new Map()
    for (const request of getPendingCommunityJoinRequests(user.userId)) {
      const current = grouped.get(request.communityId) || []
      current.push(request)
      grouped.set(request.communityId, current)
    }
    return grouped
  }, [refreshTick, user?.userId])

  const myCommunities = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return allCommunities.filter((community) =>
      (community.members || []).some((member) => String(member.userId) === String(user.userId)),
    )
  }, [allCommunities, user?.userId])

  const openedCommunity = useMemo(
    () => allCommunities.find((community) => community.id === expandedCommunityId) ?? null,
    [allCommunities, expandedCommunityId],
  )

  const knownInviteCandidates = useMemo(() => {
    const known = new Map()
    for (const candidate of listKnownUsers()) {
      if (!candidate?.id || !candidate?.username) continue
      known.set(candidate.id, candidate.username)
    }
    for (const lobby of activeLobbies ?? []) {
      if (lobby?.hostId && lobby?.hostUsername) {
        known.set(lobby.hostId, lobby.hostUsername)
      }
      for (const participant of lobby?.participants ?? []) {
        if (participant?.userId && participant?.username) {
          known.set(participant.userId, participant.username)
        }
      }
    }
    return Array.from(known.entries()).map(([id, username]) => ({ id, username }))
  }, [activeLobbies, refreshTick])

  function getCommunityContext(community) {
    const members = community.members || []
    const currentMember = members.find((member) => String(member.userId) === String(user?.userId)) ?? null
    const role = currentMember?.role ?? null
    const isMember = Boolean(currentMember)
    const isOwner = role === COMMUNITY_ROLES.OWNER
    const canEdit = canManageCommunitySettings(community, currentMember)
    const canInvite = canInviteMembers(community, currentMember)
    const canCreate = canCreatePoll(community, currentMember)
    return { members, currentMember, role, isMember, isOwner, canEdit, canInvite, canCreate }
  }

  function handleToggleCreateSport(sportName) {
    setCreateForm((current) => {
      const exists = current.sports.includes(sportName)
      return {
        ...current,
        sports: exists ? current.sports.filter((item) => item !== sportName) : [...current.sports, sportName],
      }
    })
  }

  function getNextDefaultRoleColor(existingRoles = []) {
    const usedColors = new Set((existingRoles || []).map((role) => String(role?.color || '').toLowerCase()))
    const firstUnused = DEFAULT_ROLE_COLORS.find((color) => !usedColors.has(color.toLowerCase()))
    if (firstUnused) {
      return firstUnused
    }
    return DEFAULT_ROLE_COLORS[(existingRoles?.length || 0) % DEFAULT_ROLE_COLORS.length]
  }

  function createEmptyCustomRole(existingRoles = []) {
    return {
      id: `role-draft:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
      name: '',
      color: getNextDefaultRoleColor(existingRoles),
      permissions: [],
    }
  }

  function addCreateCustomRole() {
    setCreateForm((current) => ({
      ...current,
      customRoles: [...(current.customRoles || []), createEmptyCustomRole(current.customRoles || [])],
    }))
  }

  function updateCreateCustomRole(roleId, field, value) {
    setCreateForm((current) => ({
      ...current,
      customRoles: (current.customRoles || []).map((role) => (role.id === roleId ? { ...role, [field]: value } : role)),
    }))
  }

  function toggleCreateRolePermission(roleId, permissionKey) {
    const currentRoles = createForm.customRoles || []
    const role = currentRoles.find((item) => item.id === roleId)
    if (!role) return
    const hasPermission = (role.permissions || []).includes(permissionKey)
    updateCreateCustomRole(
      roleId,
      'permissions',
      hasPermission
        ? (role.permissions || []).filter((permission) => permission !== permissionKey)
        : [...(role.permissions || []), permissionKey],
    )
  }

  function removeCreateCustomRole(roleId) {
    setCreateForm((current) => ({
      ...current,
      customRoles: (current.customRoles || []).filter((role) => role.id !== roleId),
    }))
  }

  function handleCreateCommunity(event) {
    event.preventDefault()
    if (!user?.userId) {
      return
    }
    try {
      const createdCommunity = createCommunity({
        ownerId: user.userId,
        ownerUsername: user.username ?? 'Player',
        name: createForm.name,
        description: createForm.description,
        sports: createForm.sports,
        joinPolicy: createForm.joinPolicy,
        customRoles: createForm.customRoles || [],
        pictureUrl: createForm.pictureUrl,
      })

      let invitesSentCount = 0
      const inviteCandidates = listFriends(user.userId)
        .filter((friend) => friend?.friendId && friend?.friendUsername)
        .filter((friend) => createInviteFriendIds.includes(String(friend.friendId)))

      for (const friend of inviteCandidates) {
        try {
          inviteToCommunity({
            communityId: createdCommunity.id,
            senderId: user.userId,
            senderUsername: user.username ?? 'Player',
            receiverId: friend.friendId,
            receiverUsername: friend.friendUsername,
          })
          invitesSentCount += 1
        } catch {
        }
      }

      setCreateForm({ ...EMPTY_CREATE_FORM })
      setCreateInviteFriendIds([])
      setIsCreateInviteModalOpen(false)
      setIsCreateOpen(false)
      setStatus(
        invitesSentCount > 0
          ? `Community created. Sent ${invitesSentCount} invitation${invitesSentCount === 1 ? '' : 's'}.`
          : 'Community created.',
      )
    } catch (creationError) {
      setError(creationError.message)
    }
  }

  function handleJoinCommunity(communityId) {
    if (!user?.userId) {
      return
    }
    try {
      joinCommunity({
        communityId,
        userId: user.userId,
        username: user.username ?? 'Player',
      })
      setStatus('You joined the community.')
      setExpandedCommunityId(communityId)
    } catch (joinError) {
      setError(joinError.message)
    }
  }

  function handleRequestToJoinCommunity(communityId) {
    if (!user?.userId) {
      return
    }
    try {
      requestToJoinCommunity({
        communityId,
        requesterId: user.userId,
        requesterUsername: user.username ?? 'Player',
      })
      setStatus('Request to join sent to the community host.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function handleJoinRequestDecision(request, accept) {
    if (!user?.userId || !request?.id) {
      return
    }
    try {
      respondToCommunityJoinRequest({
        requestId: request.id,
        hostUserId: user.userId,
        accept,
      })
      setStatus(
        accept
          ? `@${request.requesterUsername} joined ${request.communityName}.`
          : `Join request from @${request.requesterUsername} declined.`,
      )
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function openCommunity(communityId) {
    setExpandedCommunityId(communityId)
    setSettingsCommunityId('')
  }

  function resetCreateForm() {
    setCreateForm({ ...EMPTY_CREATE_FORM })
    setCreateInviteFriendIds([])
    setIsCreateInviteModalOpen(false)
    setIsCreateOpen(false)
  }

  function requestCloseCreate() {
    if (isCreateFormDirty(createForm, createInviteFriendIds)) {
      setUnsavedPrompt({ onConfirm: resetCreateForm })
      return
    }
    resetCreateForm()
  }

  function clearEditForm(communityId) {
    setEditForms((current) => {
      const next = { ...current }
      delete next[communityId]
      return next
    })
  }

  function requestBackFromSettings(community) {
    if (isEditFormDirty(community, editForms)) {
      setUnsavedPrompt({
        onConfirm: () => {
          clearEditForm(community.id)
          setSettingsCommunityId('')
        },
      })
      return
    }
    setSettingsCommunityId('')
  }

  function requestCloseCommunityView(community, isSettingsView) {
    if (isSettingsView && isEditFormDirty(community, editForms)) {
      setUnsavedPrompt({
        onConfirm: () => {
          clearEditForm(community.id)
          setExpandedCommunityId('')
          setSettingsCommunityId('')
        },
      })
      return
    }
    setExpandedCommunityId('')
    setSettingsCommunityId('')
  }

  function renderLeaveConfirmBanner() {
    if (!leaveConfirmCommunity) {
      return null
    }

    return (
      <div className="communities-leave-confirm" role="alertdialog" aria-modal="true" aria-labelledby="leave-community-title">
        <div className="communities-leave-confirm__content card">
          <p id="leave-community-title">
            Are you sure you want to leave <strong>{leaveConfirmCommunity.name}</strong>?
          </p>
          <div className="communities-row-actions communities-leave-confirm__actions">
            <button type="button" className="button-danger button-small" onClick={confirmLeaveCommunity}>
              Leave
            </button>
            <button type="button" className="button-secondary button-small" onClick={cancelLeaveCommunity}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    )
  }

  function renderUnsavedChangesModal() {
    if (!unsavedPrompt) {
      return null
    }

    return (
      <div className="communities-unsaved-modal" role="dialog" aria-modal="true" aria-labelledby="unsaved-changes-title">
        <div className="communities-invite-modal__backdrop" onClick={() => setUnsavedPrompt(null)} />
        <div className="communities-unsaved-modal__panel card">
          <h4 id="unsaved-changes-title">Leave without saving?</h4>
          <p>You have unsaved changes. If you leave now, your modifications will be lost.</p>
          <div className="communities-row-actions communities-unsaved-modal__actions">
            <button
              type="button"
              className="button-danger button-small"
              onClick={() => {
                unsavedPrompt.onConfirm?.()
                setUnsavedPrompt(null)
              }}
            >
              Leave without saving
            </button>
            <button type="button" className="button-secondary button-small" onClick={() => setUnsavedPrompt(null)}>
              Keep editing
            </button>
          </div>
        </div>
      </div>
    )
  }

  function requestLeaveCommunity(community) {
    if (!user?.userId || !community) {
      return
    }
    setLeaveConfirmCommunity(community)
  }

  function cancelLeaveCommunity() {
    setLeaveConfirmCommunity(null)
  }

  function confirmLeaveCommunity() {
    if (!leaveConfirmCommunity) {
      return
    }
    handleLeaveCommunity(leaveConfirmCommunity)
    setLeaveConfirmCommunity(null)
  }

  function handleLeaveCommunity(community) {
    if (!user?.userId) {
      return
    }
    try {
      leaveCommunity({
        communityId: community.id,
        userId: user.userId,
      })
      setStatus('You left the community.')
      if (expandedCommunityId === community.id) {
        setExpandedCommunityId('')
      }
    } catch (leaveError) {
      setError(leaveError.message)
    }
  }

  function getOrCreateEditForm(community) {
    const edited = editForms[community.id]
    const baseline = {
      name: community.name,
      description: community.description || '',
      joinPolicy: community.joinPolicy || COMMUNITY_JOIN_POLICIES.OPEN,
      sports: community.sports || [],
      customRoles: community.customRoles || [],
    }
    if (!edited) {
      return { ...baseline, pictureUrl: community.pictureUrl ?? null }
    }
    return {
      ...baseline,
      ...edited,
      pictureUrl: Object.prototype.hasOwnProperty.call(edited, 'pictureUrl')
        ? edited.pictureUrl
        : community.pictureUrl ?? null,
    }
  }

  function updateEditForm(communityId, field, value) {
    const sourceCommunity = allCommunities.find((community) => community.id === communityId)
    const baseForm = sourceCommunity
      ? {
          name: sourceCommunity.name,
          description: sourceCommunity.description || '',
          joinPolicy: sourceCommunity.joinPolicy || COMMUNITY_JOIN_POLICIES.OPEN,
          sports: sourceCommunity.sports || [],
          customRoles: sourceCommunity.customRoles || [],
          pictureUrl: sourceCommunity.pictureUrl ?? null,
        }
      : {
          name: '',
          description: '',
          joinPolicy: COMMUNITY_JOIN_POLICIES.OPEN,
          sports: [],
          customRoles: [],
          pictureUrl: null,
        }
    setEditForms((current) => ({
      ...current,
      [communityId]: {
        ...baseForm,
        ...(current[communityId] || {}),
        [field]: value,
      },
    }))
  }

  function toggleEditSport(community, sportName) {
    const form = getOrCreateEditForm(community)
    const exists = (form.sports || []).includes(sportName)
    updateEditForm(
      community.id,
      'sports',
      exists ? (form.sports || []).filter((item) => item !== sportName) : [...(form.sports || []), sportName],
    )
  }

  function saveCommunitySettings(community) {
    if (!user?.userId) {
      return
    }
    const form = getOrCreateEditForm(community)
    const edited = editForms[community.id]
    try {
      updateCommunitySettings({
        communityId: community.id,
        actorId: user.userId,
        name: form.name,
        description: form.description,
        sports: form.sports || [],
        joinPolicy: form.joinPolicy,
        customRoles: form.customRoles || [],
        pictureUrl:
          edited && Object.prototype.hasOwnProperty.call(edited, 'pictureUrl') ? form.pictureUrl : undefined,
      })
      clearEditForm(community.id)
      setStatus('Community settings updated.')
    } catch (settingsError) {
      setError(settingsError.message)
    }
  }

  function handleDeleteCommunity(community) {
    if (!user?.userId) {
      return
    }
    const confirmed = window.confirm('Are you sure you want to remove this community?')
    if (!confirmed) {
      return
    }
    try {
      deleteCommunity({
        communityId: community.id,
        actorId: user.userId,
      })
      setStatus('Community deleted.')
      if (expandedCommunityId === community.id) {
        setExpandedCommunityId('')
      }
      if (settingsCommunityId === community.id) {
        setSettingsCommunityId('')
      }
      setEditForms((current) => {
        const next = { ...current }
        delete next[community.id]
        return next
      })
    } catch (deleteError) {
      setError(deleteError.message)
    }
  }

  function handleMemberRoleChange(community, targetUserId, nextRole) {
    if (!user?.userId) {
      return
    }
    try {
      updateCommunityMemberCustomRole({
        communityId: community.id,
        actorId: user.userId,
        targetUserId,
        customRoleId: nextRole || null,
      })
      setStatus('Member role updated.')
    } catch (roleError) {
      setError(roleError.message)
    }
  }

  function handleKickMember(community, targetMember) {
    if (!user?.userId || !targetMember?.userId) {
      return
    }
    const confirmed = window.confirm('Are you sure you want to remove this person?')
    if (!confirmed) {
      return
    }
    try {
      kickCommunityMember({
        communityId: community.id,
        actorId: user.userId,
        targetUserId: targetMember.userId,
      })
      setStatus(`@${targetMember.username} was removed from the community.`)
    } catch (kickError) {
      setError(kickError.message)
    }
  }

  function addEditCustomRole(community) {
    const form = getOrCreateEditForm(community)
    updateEditForm(
      community.id,
      'customRoles',
      [...(form.customRoles || []), createEmptyCustomRole(form.customRoles || [])],
    )
  }

  function updateEditCustomRole(community, roleId, field, value) {
    const form = getOrCreateEditForm(community)
    updateEditForm(
      community.id,
      'customRoles',
      (form.customRoles || []).map((role) => (role.id === roleId ? { ...role, [field]: value } : role)),
    )
  }

  function toggleEditRolePermission(community, roleId, permissionKey) {
    const form = getOrCreateEditForm(community)
    const role = (form.customRoles || []).find((item) => item.id === roleId)
    if (!role) return
    const hasPermission = (role.permissions || []).includes(permissionKey)
    updateEditCustomRole(
      community,
      roleId,
      'permissions',
      hasPermission
        ? (role.permissions || []).filter((permission) => permission !== permissionKey)
        : [...(role.permissions || []), permissionKey],
    )
  }

  function removeEditCustomRole(community, roleId) {
    const form = getOrCreateEditForm(community)
    updateEditForm(
      community.id,
      'customRoles',
      (form.customRoles || []).filter((role) => role.id !== roleId),
    )
  }

  function getInviteCandidatesForCommunity(community) {
    const memberIds = new Set((community.members || []).map((member) => String(member.userId)))
    return knownInviteCandidates
      .filter((candidate) => String(candidate.id) !== String(user?.userId))
      .filter((candidate) => !memberIds.has(String(candidate.id)))
      .sort((a, b) => a.username.localeCompare(b.username))
  }

  function getMemberCustomRole(community, member) {
    return getCommunityCustomRole(community, member?.customRoleId)
  }

  function getMemberRoleBadgeStyle(community, member) {
    if (!member) {
      return undefined
    }
    if (member.role === COMMUNITY_ROLES.OWNER) {
      return {
        background: '#fff3e0',
        color: '#b26a00',
      }
    }
    const customRole = getMemberCustomRole(community, member)
    const color = customRole?.color || '#8b95a4'
    return {
      background: `${color}22`,
      color,
    }
  }

  function getMemberRoleLabel(community, member) {
    if (!member) {
      return 'Member'
    }
    if (member.role === COMMUNITY_ROLES.OWNER) {
      return ROLE_LABELS[COMMUNITY_ROLES.OWNER]
    }
    const customRole = getMemberCustomRole(community, member)
    if (customRole?.name) {
      return customRole.name
    }
    return ROLE_LABELS[COMMUNITY_ROLES.MEMBER]
  }

  function getPollForm(communityId) {
    const current = pollForms[communityId] || {}
    const options = Array.isArray(current.options) ? current.options : DEFAULT_POLL_FORM.options
    return {
      question: typeof current.question === 'string' ? current.question : DEFAULT_POLL_FORM.question,
      options: options.length >= 2 ? options : [...options, ...Array.from({ length: 2 - options.length }, () => '')],
      allowMultipleAnswers:
        typeof current.allowMultipleAnswers === 'boolean'
          ? current.allowMultipleAnswers
          : DEFAULT_POLL_FORM.allowMultipleAnswers,
    }
  }

  function updatePollForm(communityId, field, value) {
    const base = getPollForm(communityId)
    setPollForms((current) => ({
      ...current,
      [communityId]: {
        ...base,
        ...(current[communityId] || {}),
        [field]: value,
      },
    }))
  }

  function submitPoll(community) {
    if (!user?.userId) {
      return
    }
    const form = getPollForm(community.id)
    const options = (form.options || []).map((item) => item.trim()).filter(Boolean)

    try {
      createCommunityPoll({
        communityId: community.id,
        actorId: user.userId,
        question: form.question,
        options,
        allowMultipleAnswers: Boolean(form.allowMultipleAnswers),
      })
      updatePollForm(community.id, 'question', '')
      updatePollForm(community.id, 'options', ['', ''])
      updatePollForm(community.id, 'allowMultipleAnswers', false)
      setIsPollComposerOpenByCommunity((current) => ({ ...current, [community.id]: false }))
      setStatus('Poll created.')
    } catch (pollError) {
      setError(pollError.message)
    }
  }

  function updatePollOptionText(communityId, optionIndex, text) {
    const form = getPollForm(communityId)
    const nextOptions = [...(form.options || [])]
    nextOptions[optionIndex] = text
    updatePollForm(communityId, 'options', nextOptions)
  }

  function addPollOptionField(communityId) {
    const form = getPollForm(communityId)
    const nextOptions = [...(form.options || [])]
    if (nextOptions.length >= 10) {
      return
    }
    nextOptions.push('')
    updatePollForm(communityId, 'options', nextOptions)
  }

  function removePollOptionField(communityId, optionIndex) {
    const form = getPollForm(communityId)
    const nextOptions = [...(form.options || [])]
    if (nextOptions.length <= 2) {
      return
    }
    nextOptions.splice(optionIndex, 1)
    updatePollForm(communityId, 'options', nextOptions)
  }

  function voteInPoll(community, poll, optionId) {
    if (!user?.userId) {
      return
    }
    try {
      voteCommunityPoll({
        communityId: community.id,
        pollId: poll.id,
        actorId: user.userId,
        optionId,
      })
    } catch (voteError) {
      setError(voteError.message)
    }
  }

  function closePoll(community, poll) {
    if (!user?.userId) {
      return
    }
    try {
      closeCommunityPoll({
        communityId: community.id,
        pollId: poll.id,
        actorId: user.userId,
      })
      setStatus('Poll closed.')
    } catch (closeError) {
      setError(closeError.message)
    }
  }

  function requestClosePoll(community, poll) {
    if (!community?.id || !poll?.id) {
      return
    }
    const confirmed = window.confirm(
      `Are you sure you want to close this poll${poll.question ? `: "${poll.question}"` : ''}?`,
    )
    if (!confirmed) {
      return
    }
    closePoll(community, poll)
  }

  function sendFriendInviteToCommunity(community, friend) {
    if (!user?.userId || !friend?.friendId || !friend?.friendUsername) {
      return
    }
    try {
      inviteToCommunity({
        communityId: community.id,
        senderId: user.userId,
        senderUsername: user.username ?? 'Player',
        receiverId: friend.friendId,
        receiverUsername: friend.friendUsername,
      })
      setSentFriendInvitesByCommunity((current) => {
        const currentIds = current[community.id] || []
        if (currentIds.includes(String(friend.friendId))) {
          return current
        }
        return {
          ...current,
          [community.id]: [...currentIds, String(friend.friendId)],
        }
      })
      setIsInviteFriendsModalOpen(true)
      setStatus(`Invite sent to @${friend.friendUsername}.`)
    } catch (inviteError) {
      setError(inviteError.message)
    }
  }

  function toggleCreateInviteFriend(friendId) {
    const key = String(friendId)
    setCreateInviteFriendIds((current) => (current.includes(key) ? current.filter((id) => id !== key) : [...current, key]))
  }

  if (openedCommunity) {
    const context = getCommunityContext(openedCommunity)
    const editForm = getOrCreateEditForm(openedCommunity)
    const pollForm = getPollForm(openedCommunity.id)
    const inviteCandidates = getInviteCandidatesForCommunity(openedCommunity)
    const isSettingsView = settingsCommunityId === openedCommunity.id
    const isPollComposerOpen = Boolean(isPollComposerOpenByCommunity[openedCommunity.id])
    const openedCommunityId = String(openedCommunity.id || '').trim().toLowerCase()
    const openedCommunityName = String(openedCommunity.name || '').trim().toLowerCase()
    const communityLobbies = (activeLobbies || [])
      .filter((lobby) => {
        const scope = String(lobby?.visibilityScope || '')
          .trim()
          .toLowerCase()
        const lobbyCommunityId = String(lobby?.communityId || '')
          .trim()
          .toLowerCase()
        const lobbyCommunityName = String(lobby?.communityName || '')
          .trim()
          .toLowerCase()
        const isCommunityScoped = scope === 'community' || Boolean(lobbyCommunityId) || Boolean(lobbyCommunityName)
        const isMatchingCommunity =
          (lobbyCommunityId && lobbyCommunityId === openedCommunityId) ||
          (lobbyCommunityName && lobbyCommunityName === openedCommunityName)
        return isCommunityScoped && isMatchingCommunity
      })
      .slice()
      .sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime))
    const friendCandidates = listFriends(user?.userId || '')
      .filter((friend) => friend?.friendId && friend?.friendUsername)
      .filter((friend) => !context.members.some((member) => String(member.userId) === String(friend.friendId)))
      .sort((a, b) => a.friendUsername.localeCompare(b.friendUsername))
    const alreadySentFriendInviteIds = new Set(sentFriendInvitesByCommunity[openedCommunity.id] || [])
    const pendingJoinRequests = getPendingCommunityJoinRequestsForCommunity(openedCommunity.id)

    return (
      <>
      <div className="dashboard-panel">
        <header className="dashboard-panel__header">
          <h2>Communities</h2>
          <p className="dashboard-panel__subtitle">
            Build sport communities with join settings, ranks, invites, and polls.
          </p>
        </header>

        {status && <p className="message success">{status}</p>}
        {error && <p className="message error">{error}</p>}

        <section className="card dashboard-panel__card communities-panel__card">
          <div className="section-header communities-section-header">
            <div className="community-identity">
              <CommunityAvatar
                name={openedCommunity.name}
                pictureUrl={openedCommunity.pictureUrl}
                size="md"
              />
              <h3>{openedCommunity.name}</h3>
            </div>
            <div className="communities-row-actions">
              {context.canEdit && !isSettingsView && (
                <button
                  type="button"
                  className="button-secondary button-small"
                  onClick={() => setSettingsCommunityId(openedCommunity.id)}
                >
                  Community settings
                </button>
              )}
              {isSettingsView && (
                <button
                  type="button"
                  className="button-secondary button-small"
                  onClick={() => requestBackFromSettings(openedCommunity)}
                >
                  Back to community
                </button>
              )}
              <button
                type="button"
                className="button-secondary button-small"
                onClick={() => requestCloseCommunityView(openedCommunity, isSettingsView)}
                aria-label="Close community view"
              >
                ×
              </button>
            </div>
          </div>
          {openedCommunity.description && <p className="communities-item__description">{openedCommunity.description}</p>}
          <div className="communities-badges">
            <span className="badge badge-muted">{context.members.length} members</span>
            <span className="badge">
              {openedCommunity.joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY ? 'Invite only' : 'Free to join'}
            </span>
            {(openedCommunity.sports || []).map((sport) => (
              <span key={sport} className="badge badge-muted">
                {sport}
              </span>
            ))}
            {context.role && (
              <span className="badge" style={getMemberRoleBadgeStyle(openedCommunity, context.currentMember)}>
                {getMemberRoleLabel(openedCommunity, context.currentMember)}
              </span>
            )}
          </div>
          {!context.isMember && openedCommunity.joinPolicy === COMMUNITY_JOIN_POLICIES.OPEN && (
            <div className="communities-row-actions">
              <button type="button" className="button-secondary button-small" onClick={() => handleJoinCommunity(openedCommunity.id)}>
                Join
              </button>
            </div>
          )}
          {!context.isMember && openedCommunity.joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY && (
            <div className="communities-row-actions">
              <button
                type="button"
                className="button-secondary button-small"
                onClick={() => handleRequestToJoinCommunity(openedCommunity.id)}
                disabled={myPendingJoinRequestIds.has(openedCommunity.id)}
              >
                {myPendingJoinRequestIds.has(openedCommunity.id) ? 'Requested' : 'Request to join'}
              </button>
            </div>
          )}
          {context.isMember && context.role !== COMMUNITY_ROLES.OWNER && (
            <div className="communities-row-actions">
              <button type="button" className="button-danger button-small" onClick={() => requestLeaveCommunity(openedCommunity)}>
                Leave
              </button>
            </div>
          )}

          {isSettingsView ? (
            context.canEdit ? (
              <div className="communities-item__body">
                <section className="communities-block">
                  <h5>Community settings</h5>
                  <div className="communities-form communities-form--compact">
                    <div className="community-avatar-field">
                      <CommunityAvatar
                        name={editForm.name ?? openedCommunity.name}
                        pictureUrl={editForm.pictureUrl}
                        editable
                        showRemove
                        size="lg"
                        onPictureChange={(nextPictureUrl) =>
                          updateEditForm(openedCommunity.id, 'pictureUrl', nextPictureUrl)
                        }
                        onError={setError}
                      />
                      <p className="community-avatar-field__hint">
                        Optional community picture. Leave empty to use the default group icon.
                      </p>
                    </div>
                    <input
                      type="text"
                      value={editForm.name ?? openedCommunity.name}
                      onChange={(event) => updateEditForm(openedCommunity.id, 'name', event.target.value)}
                    />
                    <textarea
                      value={editForm.description ?? openedCommunity.description ?? ''}
                      onChange={(event) => updateEditForm(openedCommunity.id, 'description', event.target.value)}
                    />
                    <select
                      value={editForm.joinPolicy ?? openedCommunity.joinPolicy}
                      onChange={(event) => updateEditForm(openedCommunity.id, 'joinPolicy', event.target.value)}
                    >
                      <option value={COMMUNITY_JOIN_POLICIES.OPEN}>Free to join</option>
                      <option value={COMMUNITY_JOIN_POLICIES.INVITE_ONLY}>Invite only</option>
                    </select>
                    <div className="communities-sport-pills">
                      {allSports.map((sport) => (
                        <button
                          key={`${openedCommunity.id}:${sport}`}
                          type="button"
                          className={`communities-sport-pill ${
                            (editForm.sports || openedCommunity.sports || []).includes(sport) ? 'is-active' : ''
                          }`}
                          onClick={() => toggleEditSport(openedCommunity, sport)}
                        >
                          {sport}
                        </button>
                      ))}
                    </div>
                    <section className="communities-block">
                      <h5>Create roles</h5>
                      <p className="communities-role-permissions-hint">
                        Permissions are optional. Roles without any permission appear only as labels in the member list.
                      </p>
                      {(editForm.customRoles || []).length === 0 ? (
                        <button
                          type="button"
                          className="button-secondary button-small"
                          onClick={() => addEditCustomRole(openedCommunity)}
                        >
                          + Add role
                        </button>
                      ) : (
                        <div className="communities-members-list communities-members-list--scrollable">
                          {(editForm.customRoles || []).map((role) => (
                            <div key={`edit-role:${openedCommunity.id}:${role.id}`} className="communities-member-row communities-role-row">
                              <div className="communities-role-row__main">
                                <input
                                  type="text"
                                  value={role.name || ''}
                                  placeholder="Role name"
                                  onChange={(event) => updateEditCustomRole(openedCommunity, role.id, 'name', event.target.value)}
                                />
                                <div className="communities-role-color-picker">
                                  <label
                                    htmlFor={`edit-role-color:${openedCommunity.id}:${role.id}`}
                                    className="communities-role-color-dot"
                                    style={{ backgroundColor: role.color || '#1f4fd6' }}
                                    title="Choose role color"
                                  />
                                  <input
                                    id={`edit-role-color:${openedCommunity.id}:${role.id}`}
                                    type="color"
                                    className="communities-role-color-input"
                                    value={role.color || '#1f4fd6'}
                                    onChange={(event) => updateEditCustomRole(openedCommunity, role.id, 'color', event.target.value)}
                                    aria-label={`Choose color for role ${role.name || ''}`}
                                  />
                                </div>
                                <div className="communities-sport-pills">
                                  {PERMISSION_OPTIONS.map((permission) => (
                                    <button
                                      key={`edit-role:${role.id}:${permission.key}`}
                                      type="button"
                                      className={`communities-sport-pill ${
                                        (role.permissions || []).includes(permission.key) ? 'is-active' : ''
                                      }`}
                                      onClick={() => toggleEditRolePermission(openedCommunity, role.id, permission.key)}
                                    >
                                      {permission.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="communities-role-remove"
                                onClick={() => removeEditCustomRole(openedCommunity, role.id)}
                                aria-label={`Remove role ${role.name || ''}`}
                                title="Remove role"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      {(editForm.customRoles || []).length > 0 && (
                        <button
                          type="button"
                          className="button-secondary button-small"
                          onClick={() => addEditCustomRole(openedCommunity)}
                        >
                          + Add role
                        </button>
                      )}
                    </section>
                    <button type="button" className="button-secondary button-small" onClick={() => saveCommunitySettings(openedCommunity)}>
                      Save settings
                    </button>
                    {context.isOwner && (
                      <button
                        type="button"
                        className="button-danger button-small communities-delete-btn"
                        onClick={() => handleDeleteCommunity(openedCommunity)}
                      >
                        Delete community
                      </button>
                    )}
                  </div>
                </section>
              </div>
            ) : (
              <p className="dashboard-panel__placeholder">You do not have permission to edit community settings.</p>
            )
          ) : context.isMember ? (
            <div className="communities-item__body">
              {context.isOwner && (
                <section className="communities-block">
                  <h5>
                    Join requests
                    {pendingJoinRequests.length > 0 && (
                      <span className="badge communities-notification-badge">{pendingJoinRequests.length}</span>
                    )}
                  </h5>
                  {pendingJoinRequests.length === 0 ? (
                    <p className="dashboard-panel__placeholder">No pending join requests.</p>
                  ) : (
                    <div className="dashboard-social__requests">
                      {pendingJoinRequests.map((request) => (
                        <div key={request.id} className="dashboard-social__friend-row dashboard-social__invite-row">
                          <div className="dashboard-social__invite-text">
                            <strong>@{request.requesterUsername}</strong> requested to join this community
                          </div>
                          <div className="dashboard-social__friend-actions notifications-panel__actions">
                            <button
                              type="button"
                              className="button-secondary button-small"
                              onClick={() => handleJoinRequestDecision(request, true)}
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              className="button-danger button-small notifications-panel__decline-btn"
                              onClick={() => handleJoinRequestDecision(request, false)}
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {context.canInvite && (
                <section className="communities-block">
                  <div className="communities-inline-invite">
                    <span>Invite friends</span>
                    <button
                      type="button"
                      className="communities-inline-invite__plus"
                      onClick={() => setIsInviteFriendsModalOpen(true)}
                      aria-label="Open invite friends"
                      title="Invite friends"
                      disabled={inviteCandidates.length === 0}
                    >
                      <InviteFriendsIcon />
                    </button>
                  </div>
                  {inviteCandidates.length === 0 && (
                    <p className="dashboard-panel__placeholder">No users available to invite right now.</p>
                  )}
                </section>
              )}

              <section className="communities-block">
                <button
                  type="button"
                  className="communities-block__toggle"
                  onClick={() => setIsMembersOpen((current) => !current)}
                  aria-expanded={isMembersOpen}
                >
                  <span>Members</span>
                  <span className={`communities-block__arrow ${isMembersOpen ? 'is-open' : ''}`}>▾</span>
                </button>

                {isMembersOpen && (
                  <div className="communities-members-list communities-members-list--scrollable">
                    {context.members
                      .slice()
                      .sort((a, b) => a.username.localeCompare(b.username))
                      .map((member) => (
                        <div key={member.userId} className="communities-member-row">
                          <span className="communities-row-actions">
                            <span>@{member.username}</span>
                            <span className="badge" style={getMemberRoleBadgeStyle(openedCommunity, member)}>
                              {getMemberRoleLabel(openedCommunity, member)}
                            </span>
                          </span>
                          {((context.isOwner && member.userId !== user?.userId && member.role !== COMMUNITY_ROLES.OWNER)
                            || canKickCommunityMember(openedCommunity, context.currentMember, member)) && (
                            <span className="communities-member-row__controls">
                              {context.isOwner && member.userId !== user?.userId && member.role !== COMMUNITY_ROLES.OWNER && (
                                <select
                                  className="communities-member-role-select"
                                  value={member.customRoleId || BASIC_MEMBER_CUSTOM_ROLE_ID}
                                  onChange={(event) => handleMemberRoleChange(openedCommunity, member.userId, event.target.value)}
                                >
                                  <option value={BASIC_MEMBER_CUSTOM_ROLE_ID}>Member</option>
                                  {(openedCommunity.customRoles || []).map((role) => (
                                    <option key={role.id} value={role.id}>
                                      {role.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {canKickCommunityMember(openedCommunity, context.currentMember, member) && (
                                <button
                                  type="button"
                                  className="button-danger button-small lobby-kick-btn"
                                  onClick={() => handleKickMember(openedCommunity, member)}
                                >
                                  Kick
                                </button>
                              )}
                            </span>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </section>

              <section className="communities-block">
                <h5>Community lobbies</h5>
                {communityLobbies.length === 0 ? (
                  <p className="dashboard-panel__placeholder">No active community lobbies yet.</p>
                ) : (
                  <div className="communities-members-list communities-members-list--scrollable">
                    {communityLobbies.map((lobby) => (
                      <article key={`community-lobby:${openedCommunity.id}:${lobby.id}`} className="lobby-item">
                        <LobbyCountdown dateTime={lobby.dateTime} className="lobby-item__countdown" />
                        <div className="lobby-item__content">
                          <h4 className="lobby-item__title">
                            {lobby.sport} -{' '}
                            <a
                              href={buildGoogleMapsLocationUrl(lobby.location, lobby.locationLat, lobby.locationLon, lobby.sport)}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="lobby-location-link"
                              aria-label={`Open ${lobby.location} in Google Maps`}
                              title="Open in Google Maps"
                            >
                              {lobby.location}
                            </a>
                          </h4>
                          <div className="lobby-item__badges">
                            <span
                              className={`badge ${
                                classifyVenuePricingFromLocation(lobby.location) === VENUE_PRICING.PAID
                                  ? 'badge-paid'
                                  : 'badge-free'
                              }`}
                            >
                              {getVenuePricingLabel(classifyVenuePricingFromLocation(lobby.location))}
                            </span>
                            <span className="badge badge-muted">Community</span>
                            {String(lobby.hostId) === String(user?.userId) && <span className="badge badge-host">Host</span>}
                            {Boolean(lobby.recommended) && <span className="badge">Recommended</span>}
                          </div>
                          <p>Start: {formatLobbyDateTime(lobby.dateTime)}</p>
                          <p>
                            Players: {lobby.participantCount}/{lobby.maxPlayers}
                          </p>
                          <p className="hint">Host: {lobby.hostUsername ?? '-'}</p>
                        </div>
                        <div className="lobby-actions">
                          <button type="button" className="button-secondary" onClick={() => onOpenLobby?.(lobby.id)}>
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onJoinLobby?.(lobby.id)}
                            disabled={
                              !user ||
                              (Array.isArray(lobby.participantIds) && lobby.participantIds.includes(user.userId)) ||
                              lobby.availableSpots < 1
                            }
                          >
                            Join
                          </button>
                          <button
                            type="button"
                            onClick={() => onLeaveLobby?.(lobby.id)}
                            disabled={
                              !user ||
                              !(Array.isArray(lobby.participantIds) && lobby.participantIds.includes(user.userId))
                            }
                          >
                            Leave
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="communities-block">
                <div className="section-header">
                  <h5>Polls</h5>
                  {context.canCreate && !isPollComposerOpen && (
                    <button
                      type="button"
                      className="button-secondary button-small"
                      onClick={() =>
                        setIsPollComposerOpenByCommunity((current) => ({
                          ...current,
                          [openedCommunity.id]: true,
                        }))
                      }
                    >
                      Create poll / vote
                    </button>
                  )}
                </div>
                {(openedCommunity.polls || []).length === 0 ? (
                  <p className="dashboard-panel__placeholder">No polls yet.</p>
                ) : (
                  <div className="communities-polls">
                    {openedCommunity.polls.map((poll) => {
                      const mySelectedOptionIds = new Set(
                        (poll.options || [])
                          .filter((option) => (option.voterIds || []).includes(user?.userId))
                          .map((option) => option.id),
                      )
                      const totalVotes = (poll.options || []).reduce((sum, option) => sum + (option.voterIds || []).length, 0)
                      return (
                        <article key={poll.id} className="communities-poll-item">
                          <div className="communities-poll-item__header">
                            <p>{poll.question}</p>
                            <div className="communities-row-actions">
                              {poll.allowMultipleAnswers && <span className="badge badge-muted">Multiple answers</span>}
                              <span className="badge badge-muted">{totalVotes} votes</span>
                              {poll.closedAt ? (
                                <span className="badge badge-muted">Closed</span>
                              ) : (
                                canCloseCommunityPoll(poll, user?.userId, openedCommunity, context.currentMember) && (
                                  <button
                                    type="button"
                                    className="button-secondary button-small"
                                    onClick={() => requestClosePoll(openedCommunity, poll)}
                                  >
                                    Close poll
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                          <div className="communities-poll-options">
                            {(poll.options || []).map((option) => {
                              const isMyVote = mySelectedOptionIds.has(option.id)
                              const optionVotes = (option.voterIds || []).length
                              const percent = totalVotes > 0 ? Math.round((optionVotes / totalVotes) * 100) : 0
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  className={`communities-poll-option ${isMyVote ? 'is-voted' : ''}`}
                                  onClick={() => voteInPoll(openedCommunity, poll, option.id)}
                                  disabled={Boolean(poll.closedAt)}
                                >
                                  <div className="communities-poll-option__top">
                                    <span>{option.text}</span>
                                    <span>{optionVotes} votes</span>
                                  </div>
                                  <div className="communities-poll-option__bar">
                                    <span className="communities-poll-option__fill" style={{ width: `${percent}%` }} />
                                  </div>
                                </button>
                              )
                            })}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>
          ) : (
            <p className="dashboard-panel__placeholder">Join this community to access members, ranks, invites, and polls.</p>
          )}
        </section>

        {isInviteFriendsModalOpen && context.isMember && context.canInvite && !isSettingsView && (
          <div className="communities-invite-modal" role="dialog" aria-modal="true" aria-label="Invite friends to community">
            <div className="communities-invite-modal__backdrop" />
            <div className="communities-invite-modal__panel card">
              <div className="communities-invite-modal__header">
                <h4>Invite friends</h4>
                <button
                  type="button"
                  className="button-secondary button-small"
                  onClick={() => setIsInviteFriendsModalOpen(false)}
                  aria-label="Close invite friends popup"
                >
                  ×
                </button>
              </div>

              {friendCandidates.length === 0 ? (
                <p className="dashboard-panel__placeholder">No available friends to invite.</p>
              ) : (
                <div className="communities-invite-modal__list">
                  {friendCandidates.map((friend) => {
                    const wasSent = alreadySentFriendInviteIds.has(String(friend.friendId))
                    return (
                      <div key={`${openedCommunity.id}:friend:${friend.friendId}`} className="communities-invite-modal__row">
                        <span>@{friend.friendUsername}</span>
                        <button
                          type="button"
                          className="button-secondary button-small"
                          onClick={() => sendFriendInviteToCommunity(openedCommunity, friend)}
                          disabled={wasSent}
                        >
                          {wasSent ? 'Invitation sent' : 'Send invitation'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {context.canCreate && isPollComposerOpen && (
          <div className="communities-poll-modal" role="dialog" aria-modal="true" aria-label="Create poll">
            <div
              className="communities-poll-modal__backdrop"
              onClick={() =>
                setIsPollComposerOpenByCommunity((current) => ({
                  ...current,
                  [openedCommunity.id]: false,
                }))
              }
            />
            <div className="communities-poll-modal__panel card">
              <div className="communities-poll-modal__header">
                <h4>Create poll</h4>
                <button
                  type="button"
                  className="button-secondary button-small"
                  onClick={() =>
                    setIsPollComposerOpenByCommunity((current) => ({
                      ...current,
                      [openedCommunity.id]: false,
                    }))
                  }
                  aria-label="Close create poll popup"
                >
                  ×
                </button>
              </div>

              <div className="communities-form communities-form--compact communities-poll-composer">
                <input
                  type="text"
                  placeholder="Ask your question"
                  value={pollForm.question}
                  onChange={(event) => updatePollForm(openedCommunity.id, 'question', event.target.value)}
                />
                <div className="communities-poll-composer__options">
                  {(pollForm.options || []).map((option, index) => (
                    <div key={`poll-option-input:${openedCommunity.id}:${index}`} className="communities-poll-composer__option-row">
                      <input
                        type="text"
                        placeholder={`Option ${index + 1}`}
                        value={option}
                        onChange={(event) => updatePollOptionText(openedCommunity.id, index, event.target.value)}
                      />
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => removePollOptionField(openedCommunity.id, index)}
                        disabled={(pollForm.options || []).length <= 2}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="button-secondary button-small communities-poll-composer__add-option"
                  onClick={() => addPollOptionField(openedCommunity.id)}
                >
                  + Add option
                </button>
                <label className="communities-poll-composer__toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(pollForm.allowMultipleAnswers)}
                    onChange={(event) => updatePollForm(openedCommunity.id, 'allowMultipleAnswers', event.target.checked)}
                  />
                  Allow multiple answers
                </label>
                <div className="communities-poll-composer__actions">
                  <button
                    type="button"
                    className="button-secondary button-small"
                    onClick={() => submitPoll(openedCommunity)}
                  >
                    Create poll
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      {renderLeaveConfirmBanner()}
      {renderUnsavedChangesModal()}
      </>
    )
  }

  return (
    <>
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Communities</h2>
        <p className="dashboard-panel__subtitle">
          Build sport communities with join settings, ranks, invites, and polls.
        </p>
      </header>

      {status && <p className="message success">{status}</p>}
      {error && <p className="message error">{error}</p>}

      <section className="card dashboard-panel__card communities-panel__card">
        <h3>Create community</h3>
        {!isCreateOpen ? (
          <button type="button" className="communities-create-btn" onClick={() => setIsCreateOpen(true)}>
            Create community
          </button>
        ) : (
          <form className="communities-form" onSubmit={handleCreateCommunity}>
            <div className="community-avatar-field">
              <CommunityAvatar
                name={createForm.name || 'Community'}
                pictureUrl={createForm.pictureUrl}
                editable
                showRemove
                size="lg"
                onPictureChange={(nextPictureUrl) =>
                  setCreateForm((current) => ({ ...current, pictureUrl: nextPictureUrl }))
                }
                onError={setError}
              />
              <p className="community-avatar-field__hint">
                Optional community picture. You can skip this and use the default group icon.
              </p>
            </div>
            <input
              type="text"
              placeholder="Community name"
              value={createForm.name}
              maxLength={60}
              onChange={(event) => setCreateForm((current) => ({ ...current, name: event.target.value }))}
              required
            />
            <textarea
              placeholder="Describe your community and goals..."
              value={createForm.description}
              maxLength={300}
              onChange={(event) => setCreateForm((current) => ({ ...current, description: event.target.value }))}
            />
            <select
              value={createForm.joinPolicy}
              onChange={(event) => setCreateForm((current) => ({ ...current, joinPolicy: event.target.value }))}
            >
              <option value={COMMUNITY_JOIN_POLICIES.OPEN}>Free to join</option>
              <option value={COMMUNITY_JOIN_POLICIES.INVITE_ONLY}>Invite only</option>
            </select>
            <div className="communities-sport-pills">
              {allSports.map((sport) => (
                <button
                  key={sport}
                  type="button"
                  className={`communities-sport-pill ${createForm.sports.includes(sport) ? 'is-active' : ''}`}
                  onClick={() => handleToggleCreateSport(sport)}
                >
                  {sport}
                </button>
              ))}
            </div>
            <section className="communities-block">
              <h5>Create roles</h5>
              <p className="communities-role-permissions-hint">
                Permissions are optional. Roles without any permission appear only as labels in the member list.
              </p>
              {(createForm.customRoles || []).length === 0 ? (
                <button type="button" className="button-secondary button-small" onClick={addCreateCustomRole}>
                  + Add role
                </button>
              ) : (
                <div className="communities-members-list communities-members-list--scrollable">
                  {(createForm.customRoles || []).map((role) => (
                    <div key={`create-role:${role.id}`} className="communities-member-row communities-role-row">
                      <div className="communities-role-row__main">
                        <input
                          type="text"
                          value={role.name || ''}
                          placeholder="Role name"
                          onChange={(event) => updateCreateCustomRole(role.id, 'name', event.target.value)}
                        />
                        <div className="communities-role-color-picker">
                          <label
                            htmlFor={`create-role-color:${role.id}`}
                            className="communities-role-color-dot"
                            style={{ backgroundColor: role.color || '#1f4fd6' }}
                            title="Choose role color"
                          />
                          <input
                            id={`create-role-color:${role.id}`}
                            type="color"
                            className="communities-role-color-input"
                            value={role.color || '#1f4fd6'}
                            onChange={(event) => updateCreateCustomRole(role.id, 'color', event.target.value)}
                            aria-label={`Choose color for role ${role.name || ''}`}
                          />
                        </div>
                        <div className="communities-sport-pills">
                          {PERMISSION_OPTIONS.map((permission) => (
                            <button
                              key={`create-role:${role.id}:${permission.key}`}
                              type="button"
                              className={`communities-sport-pill ${
                                (role.permissions || []).includes(permission.key) ? 'is-active' : ''
                              }`}
                              onClick={() => toggleCreateRolePermission(role.id, permission.key)}
                            >
                              {permission.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="communities-role-remove"
                        onClick={() => removeCreateCustomRole(role.id)}
                        aria-label={`Remove role ${role.name || ''}`}
                        title="Remove role"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {(createForm.customRoles || []).length > 0 && (
                <button type="button" className="button-secondary button-small" onClick={addCreateCustomRole}>
                  + Add role
                </button>
              )}
            </section>
            <div className="communities-inline-invite">
              <span>Invite friends</span>
              <button
                type="button"
                className="communities-inline-invite__plus"
                onClick={() => setIsCreateInviteModalOpen(true)}
                aria-label="Open invite friends"
                title="Invite friends"
              >
                <InviteFriendsIcon />
              </button>
            </div>
            <div className="communities-row-actions communities-form-actions">
              <button type="submit">Create community</button>
              <button type="button" className="button-secondary" onClick={requestCloseCreate}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {isCreateInviteModalOpen && isCreateOpen && (
        <div className="communities-invite-modal" role="dialog" aria-modal="true" aria-label="Invite people to new community">
          <div className="communities-invite-modal__backdrop" />
          <div className="communities-invite-modal__panel card">
            <div className="communities-invite-modal__header">
              <h4>Invite people</h4>
              <button
                type="button"
                className="button-secondary button-small"
                onClick={() => setIsCreateInviteModalOpen(false)}
                aria-label="Close invite people popup"
              >
                ×
              </button>
            </div>

            {listFriends(user?.userId || '').filter((friend) => friend?.friendId && friend?.friendUsername).length === 0 ? (
              <p className="dashboard-panel__placeholder">You have no friends available to invite yet.</p>
            ) : (
              <div className="communities-invite-modal__list">
                {listFriends(user?.userId || '')
                  .filter((friend) => friend?.friendId && friend?.friendUsername)
                  .sort((a, b) => a.friendUsername.localeCompare(b.friendUsername))
                  .map((friend) => {
                    const isSelected = createInviteFriendIds.includes(String(friend.friendId))
                    return (
                      <div key={`create-community-friend:${friend.friendId}`} className="communities-invite-modal__row">
                        <span>@{friend.friendUsername}</span>
                        <button
                          type="button"
                          className="button-secondary button-small"
                          onClick={() => toggleCreateInviteFriend(friend.friendId)}
                        >
                          {isSelected ? 'Invitation selected' : 'Send invitation'}
                        </button>
                      </div>
                    )
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      <section className="card dashboard-panel__card communities-panel__card">
        <h3>My communities</h3>
        {myCommunities.length === 0 ? (
          <p className="dashboard-panel__placeholder">You are not part of any community yet.</p>
        ) : (
          <div className="communities-list">
            {myCommunities.map((community) => {
              const context = getCommunityContext(community)
              const pendingCount = pendingJoinRequestsByCommunityId.get(community.id)?.length ?? 0
              return (
                <article key={`my-${community.id}`} className="communities-item">
                  <div className="communities-item__header">
                    <div className="community-identity community-identity--list">
                      <CommunityAvatar
                        name={community.name}
                        pictureUrl={community.pictureUrl}
                        size="sm"
                      />
                      <div>
                      <h4>
                        <button
                          type="button"
                          className="communities-item__name-btn"
                          onClick={() => openCommunity(community.id)}
                        >
                          {community.name}
                        </button>
                        {context.isOwner && pendingCount > 0 && (
                          <span className="badge communities-notification-badge">{pendingCount}</span>
                        )}
                      </h4>
                      <div className="communities-badges">
                        <span
                          className="badge"
                          style={getMemberRoleBadgeStyle(community, context.currentMember)}
                        >
                          {getMemberRoleLabel(community, context.currentMember)}
                        </span>
                        <span className="badge badge-muted">{context.members.length} members</span>
                      </div>
                      </div>
                    </div>
                    <div className="communities-row-actions communities-row-actions--my">
                      <button
                        type="button"
                        className="button-secondary communities-open-btn"
                        onClick={() => openCommunity(community.id)}
                      >
                        Open
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="card dashboard-panel__card communities-panel__card">
        <div className="section-header">
          <h3>Browse communities</h3>
          <input
            type="search"
            placeholder="Search by name, sport or description..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="communities-search"
          />
        </div>

        {communities.length === 0 ? (
          <p className="dashboard-panel__placeholder">No communities found.</p>
        ) : (
          <div className="communities-list">
            {communities.map((community) => {
              const context = getCommunityContext(community)
              return (
                <article key={community.id} className="communities-item">
                  <div className="communities-item__header">
                    <div className="community-identity community-identity--list">
                      <CommunityAvatar
                        name={community.name}
                        pictureUrl={community.pictureUrl}
                        size="sm"
                      />
                      <div>
                      <h4>
                        <button
                          type="button"
                          className="communities-item__name-btn"
                          onClick={() => openCommunity(community.id)}
                        >
                          {community.name}
                        </button>
                      </h4>
                      {community.description && <p className="communities-item__description">{community.description}</p>}
                      <div className="communities-badges">
                        <span className="badge badge-muted">{context.members.length} members</span>
                        <span className="badge">
                          {community.joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY ? 'Invite only' : 'Free to join'}
                        </span>
                        {(community.sports || []).map((sport) => (
                          <span key={sport} className="badge badge-muted">
                            {sport}
                          </span>
                        ))}
                      </div>
                      </div>
                    </div>

                    <div className="communities-row-actions communities-row-actions--browse">
                      <button
                        type="button"
                        className="button-secondary button-small communities-open-btn"
                        onClick={() => openCommunity(community.id)}
                      >
                        Open
                      </button>
                      {!context.isMember && community.joinPolicy === COMMUNITY_JOIN_POLICIES.OPEN && (
                        <button type="button" className="button-secondary button-small" onClick={() => handleJoinCommunity(community.id)}>
                          Join
                        </button>
                      )}
                      {!context.isMember && community.joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY && (
                        <button
                          type="button"
                          className="button-secondary button-small"
                          onClick={() => handleRequestToJoinCommunity(community.id)}
                          disabled={myPendingJoinRequestIds.has(community.id)}
                        >
                          {myPendingJoinRequestIds.has(community.id) ? 'Requested' : 'Request to join'}
                        </button>
                      )}
                      {context.isMember && (
                        <>
                          {context.role !== COMMUNITY_ROLES.OWNER && (
                            <button
                              type="button"
                              className="button-danger button-small communities-leave-btn"
                              onClick={() => requestLeaveCommunity(community)}
                            >
                              Leave
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
    {renderLeaveConfirmBanner()}
    {renderUnsavedChangesModal()}
    </>
  )
}

function InviteFriendsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function buildGoogleMapsLocationUrl(location, lat, lon, sport) {
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`
  }
  const query = `${location || ''} ${sport || ''}`.trim()
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

function formatLobbyDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

