import { useEffect, useMemo, useState } from 'react'
import { listFriends, subscribeSocialUpdates } from '../../utils/friendRequestsStorage.js'
import { listKnownUsers, subscribeKnownUsersUpdates } from '../../utils/knownUsersStorage.js'
import {
  canCreatePoll,
  canInviteMembers,
  canManageCommunitySettings,
  canManageMemberRole,
  closeCommunityPoll,
  COMMUNITY_JOIN_POLICIES,
  COMMUNITY_ROLES,
  createCommunity,
  createCommunityPoll,
  inviteToCommunity,
  joinCommunity,
  leaveCommunity,
  listCommunities,
  subscribeCommunitiesUpdates,
  updateCommunityMemberRole,
  updateCommunitySettings,
  voteCommunityPoll,
} from '../../utils/communitiesStorage.js'

const ROLE_LABELS = {
  [COMMUNITY_ROLES.OWNER]: 'Owner',
  [COMMUNITY_ROLES.ADMIN]: 'Admin',
  [COMMUNITY_ROLES.MODERATOR]: 'Moderator',
  [COMMUNITY_ROLES.MEMBER]: 'Member',
}

const FALLBACK_SPORTS = [
  'Football',
  'Basketball',
  'Tennis',
  'Volleyball',
  'Running',
  'Swimming',
  'Workout',
  'Gym',
  'Climbing',
]

export default function CommunitiesPanel({ user, availableSports = [], activeLobbies = [] }) {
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

  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    joinPolicy: COMMUNITY_JOIN_POLICIES.OPEN,
    sports: [],
  })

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

  const allSports = useMemo(() => {
    const fromApi = (availableSports || []).map((sport) => sport?.displayName).filter(Boolean)
    const merged = [...fromApi, ...FALLBACK_SPORTS]
    const seen = new Set()
    return merged.filter((sport) => {
      const key = sport.toLowerCase()
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    })
  }, [availableSports])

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
    const currentMember = members.find((member) => member.userId === user?.userId) ?? null
    const role = currentMember?.role ?? null
    const isMember = Boolean(currentMember)
    const canEdit = canManageCommunitySettings(role)
    const canInvite = canInviteMembers(role)
    const canCreate = canCreatePoll(role)
    return { members, currentMember, role, isMember, canEdit, canInvite, canCreate }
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
          // Ignore invite errors per user (already invited/already member/etc).
        }
      }

      setCreateForm({
        name: '',
        description: '',
        joinPolicy: COMMUNITY_JOIN_POLICIES.OPEN,
        sports: [],
      })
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
    return (
      editForms[community.id] || {
        name: community.name,
        description: community.description || '',
        joinPolicy: community.joinPolicy || COMMUNITY_JOIN_POLICIES.OPEN,
        sports: community.sports || [],
      }
    )
  }

  function updateEditForm(communityId, field, value) {
    setEditForms((current) => ({
      ...current,
      [communityId]: {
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
    try {
      updateCommunitySettings({
        communityId: community.id,
        actorId: user.userId,
        name: form.name,
        description: form.description,
        sports: form.sports || [],
        joinPolicy: form.joinPolicy,
      })
      setStatus('Community settings updated.')
    } catch (settingsError) {
      setError(settingsError.message)
    }
  }

  function handleMemberRoleChange(community, targetUserId, nextRole) {
    if (!user?.userId) {
      return
    }
    try {
      updateCommunityMemberRole({
        communityId: community.id,
        actorId: user.userId,
        targetUserId,
        nextRole,
      })
      setStatus('Member role updated.')
    } catch (roleError) {
      setError(roleError.message)
    }
  }

  function getInviteCandidatesForCommunity(community) {
    const memberIds = new Set((community.members || []).map((member) => String(member.userId)))
    return knownInviteCandidates
      .filter((candidate) => String(candidate.id) !== String(user?.userId))
      .filter((candidate) => !memberIds.has(String(candidate.id)))
      .sort((a, b) => a.username.localeCompare(b.username))
  }

  function getPollForm(communityId) {
    return (
      pollForms[communityId] || {
        question: '',
        options: ['', ''],
        allowMultipleAnswers: false,
      }
    )
  }

  function updatePollForm(communityId, field, value) {
    setPollForms((current) => ({
      ...current,
      [communityId]: {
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
      // Keep modal open so user can continue inviting others.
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
    const friendCandidates = listFriends(user?.userId || '')
      .filter((friend) => friend?.friendId && friend?.friendUsername)
      .filter((friend) => !context.members.some((member) => String(member.userId) === String(friend.friendId)))
      .sort((a, b) => a.friendUsername.localeCompare(b.friendUsername))
    const alreadySentFriendInviteIds = new Set(sentFriendInvitesByCommunity[openedCommunity.id] || [])

    return (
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
          <div className="section-header">
            <h3>{openedCommunity.name}</h3>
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
                  onClick={() => setSettingsCommunityId('')}
                >
                  Back to community
                </button>
              )}
              <button
                type="button"
                className="button-secondary button-small"
                onClick={() => {
                  setExpandedCommunityId('')
                  setSettingsCommunityId('')
                }}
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
            {context.role && <span className="badge">{ROLE_LABELS[context.role]}</span>}
          </div>
          {!context.isMember && openedCommunity.joinPolicy === COMMUNITY_JOIN_POLICIES.OPEN && (
            <div className="communities-row-actions">
              <button type="button" className="button-secondary button-small" onClick={() => handleJoinCommunity(openedCommunity.id)}>
                Join
              </button>
            </div>
          )}
          {!context.isMember && openedCommunity.joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY && (
            <p className="dashboard-panel__placeholder">Invite only community. Ask a member to invite you.</p>
          )}
          {context.isMember && context.role !== COMMUNITY_ROLES.OWNER && (
            <div className="communities-row-actions">
              <button type="button" className="button-danger button-small" onClick={() => handleLeaveCommunity(openedCommunity)}>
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
                    <button type="button" className="button-secondary button-small" onClick={() => saveCommunitySettings(openedCommunity)}>
                      Save settings
                    </button>
                  </div>
                </section>
              </div>
            ) : (
              <p className="dashboard-panel__placeholder">You do not have permission to edit community settings.</p>
            )
          ) : context.isMember ? (
            <div className="communities-item__body">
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
                          <span>
                            @{member.username} <strong>({ROLE_LABELS[member.role]})</strong>
                          </span>
                          {canManageMemberRole(context.role, member.role, COMMUNITY_ROLES.MEMBER) &&
                            member.userId !== user?.userId && (
                              <select
                                value={member.role}
                                onChange={(event) => handleMemberRoleChange(openedCommunity, member.userId, event.target.value)}
                              >
                                {[COMMUNITY_ROLES.ADMIN, COMMUNITY_ROLES.MODERATOR, COMMUNITY_ROLES.MEMBER].map((role) => (
                                  <option key={role} value={role}>
                                    {ROLE_LABELS[role]}
                                  </option>
                                ))}
                              </select>
                            )}
                        </div>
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
                                context.canCreate && (
                                  <button
                                    type="button"
                                    className="button-secondary button-small"
                                    onClick={() => closePoll(openedCommunity, poll)}
                                  >
                                    Close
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
    )
  }

  return (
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
            <div className="communities-row-actions">
              <button type="submit" className="communities-create-btn">
                Create community
              </button>
              <button type="button" className="button-secondary button-small" onClick={() => setIsCreateOpen(false)}>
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
              return (
                <article key={`my-${community.id}`} className="communities-item">
                  <div className="communities-item__header">
                    <div>
                      <h4>{community.name}</h4>
                      <div className="communities-badges">
                        <span className="badge">{ROLE_LABELS[context.role] || 'Member'}</span>
                        <span className="badge badge-muted">{context.members.length} members</span>
                      </div>
                    </div>
                    <div className="communities-row-actions">
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => {
                          setExpandedCommunityId(community.id)
                          setSettingsCommunityId('')
                        }}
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
                    <div>
                      <h4>{community.name}</h4>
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

                    <div className="communities-row-actions">
                      <button
                        type="button"
                        className="button-secondary button-small"
                        onClick={() => {
                          setExpandedCommunityId(community.id)
                          setSettingsCommunityId('')
                        }}
                      >
                        Open
                      </button>
                      {!context.isMember && community.joinPolicy === COMMUNITY_JOIN_POLICIES.OPEN && (
                        <button type="button" className="button-secondary button-small" onClick={() => handleJoinCommunity(community.id)}>
                          Join
                        </button>
                      )}
                      {!context.isMember && community.joinPolicy === COMMUNITY_JOIN_POLICIES.INVITE_ONLY && (
                        <span className="badge badge-muted">Invite required</span>
                      )}
                      {context.isMember && (
                        <>
                          {context.role !== COMMUNITY_ROLES.OWNER && (
                            <button
                              type="button"
                              className="button-danger button-small"
                              onClick={() => handleLeaveCommunity(community)}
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
  )
}

function InviteFriendsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

