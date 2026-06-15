import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import DashboardSidebar from '../components/dashboard/DashboardSidebar.jsx'
import DashboardSocialPanel from '../components/dashboard/DashboardSocialPanel.jsx'
import CommunitiesPanel from '../components/dashboard/CommunitiesPanel.jsx'
import DiscoverSportsPanel from '../components/dashboard/DiscoverSportsPanel.jsx'
import FriendsPanel from '../components/dashboard/FriendsPanel.jsx'
import LobbiesPanel from '../components/dashboard/LobbiesPanel.jsx'
import NotificationsPanel from '../components/dashboard/NotificationsPanel.jsx'
import ProfilePanel from '../components/dashboard/ProfilePanel.jsx'
import StatisticsPanel from '../components/dashboard/StatisticsPanel.jsx'
import LobbyDetailPanel from '../components/LobbyDetailPanel.jsx'
import UserQuickProfileModal from '../components/UserQuickProfileModal.jsx'
import LobbyInvitePopup from '../components/LobbyInvitePopup.jsx'
import CommunityJoinRequestPopup from '../components/CommunityJoinRequestPopup.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import {
  createLobby,
  getActiveLobbies,
  getSports,
  getUserProfile,
  joinLobby,
  leaveLobby,
} from '../sportlinkApi.js'
import { isSessionExpiredError } from '../utils/tokenUtils.js'
import { rememberKnownUsers } from '../utils/knownUsersStorage.js'
import { saveCachedProfilePicture } from '../utils/profilePictureCache.js'
import {
  declineLobbyInvite,
  getPendingIncomingLobbyInvites,
  markLobbyInviteAccepted,
  subscribeLobbyInvitesUpdates,
} from '../utils/lobbyInvitesStorage.js'
import {
  buildLobbyNotificationFeed,
  clearLobbyNotificationsForLobby,
  pruneLobbyNotifications,
  recordLobbyJoinedNotification,
  subscribeLobbyNotificationsUpdates,
} from '../utils/lobbyNotificationsStorage.js'
import { listCommunities, getPendingCommunityInvites, getPendingCommunityJoinRequests, respondToCommunityJoinRequest, subscribeCommunitiesUpdates } from '../utils/communitiesStorage.js'
import { areFriends, listFriends } from '../utils/friendRequestsStorage.js'

const VALID_SECTIONS = new Set(['lobbies', 'notifications', 'discover-sports', 'communities', 'profile', 'friends', 'statistics'])

export default function HomePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, logout, updateUser } = useAuth()

  const [activeSection, setActiveSection] = useState(() => {
    const section = searchParams.get('section')
    return VALID_SECTIONS.has(section) ? section : 'lobbies'
  })

  const [profile, setProfile] = useState(null)
  const [activeLobbies, setActiveLobbies] = useState([])
  const [communityVisibleLobbies, setCommunityVisibleLobbies] = useState([])
  const [availableSports, setAvailableSports] = useState([])
  const [isLoadingLobbies, setIsLoadingLobbies] = useState(false)
  const [globalError, setGlobalError] = useState('')
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage ?? '')
  const [selectedLobbyId, setSelectedLobbyId] = useState(null)
  const [quickProfileUserId, setQuickProfileUserId] = useState(null)
  const [chatLobbyId, setChatLobbyId] = useState(null)
  const [chatFriend, setChatFriend] = useState(null)
  const [isSocialCollapsed, setIsSocialCollapsed] = useState(false)
  const [inviteTick, setInviteTick] = useState(0)
  const [lobbyNotificationsTick, setLobbyNotificationsTick] = useState(0)
  const [communitiesTick, setCommunitiesTick] = useState(0)
  const [hiddenInviteIds, setHiddenInviteIds] = useState([])
  const [hiddenJoinRequestIds, setHiddenJoinRequestIds] = useState([])
  const [filters, setFilters] = useState({
    sport: '',
    search: '',
    sort: 'date',
  })
  const [createLobbyForm, setCreateLobbyForm] = useState({
    sport: '',
    location: '',
    locationLat: null,
    locationLon: null,
    locationPricing: '',
    dateTime: '',
    maxPlayers: 10,
    visibilityScope: 'for-all',
    communityId: '',
    communityName: '',
  })
  const [isCreateLobbyOpen, setIsCreateLobbyOpen] = useState(false)

  const canCreateLobby = useMemo(() => Boolean(user?.onboardingComplete), [user])

  const myLobbies = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return activeLobbies.filter(
      (lobby) => lobby.hostId === user.userId || lobby.participantIds?.includes(user.userId),
    )
  }, [activeLobbies, user?.userId])

  const pendingLobbyInvites = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return getPendingIncomingLobbyInvites(user.userId)
  }, [inviteTick, user?.userId])

  const pendingCommunityInvites = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return getPendingCommunityInvites(user.userId)
  }, [communitiesTick, user?.userId])

  const pendingCommunityJoinRequests = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return getPendingCommunityJoinRequests(user.userId)
  }, [communitiesTick, user?.userId])

  const notificationCount = useMemo(() => {
    const lobbyUpdates = user?.userId
      ? buildLobbyNotificationFeed({
          userId: user.userId,
          activeLobbies: communityVisibleLobbies,
        }).filter((item) => item.isUnread).length
      : 0
    return pendingLobbyInvites.length + pendingCommunityInvites.length + pendingCommunityJoinRequests.length + lobbyUpdates
  }, [
    pendingLobbyInvites,
    pendingCommunityInvites,
    pendingCommunityJoinRequests,
    user?.userId,
    communityVisibleLobbies,
    lobbyNotificationsTick,
  ])

  const myCommunities = useMemo(() => {
    if (!user?.userId) {
      return []
    }
    return listCommunities().filter((community) =>
      (community.members || []).some((member) => String(member.userId) === String(user.userId)),
    )
  }, [communitiesTick, user?.userId])

  const visibleCommunityIds = useMemo(() => myCommunities.map((community) => community.id), [myCommunities])

  const activeInvitePopup = useMemo(() => {
    return pendingLobbyInvites.find((invite) => !hiddenInviteIds.includes(invite.id)) ?? null
  }, [pendingLobbyInvites, hiddenInviteIds])

  const activeJoinRequestPopup = useMemo(() => {
    return pendingCommunityJoinRequests.find((request) => !hiddenJoinRequestIds.includes(request.id)) ?? null
  }, [pendingCommunityJoinRequests, hiddenJoinRequestIds])

  const refreshLobbies = useCallback(async () => {
    if (!user?.accessToken) {
      return
    }
    setIsLoadingLobbies(true)
    setGlobalError('')
    try {
      const [filteredResponse, unfilteredCommunityResponse] = await Promise.all([
        getActiveLobbies({
          sport: filters.sport,
          search: filters.search.trim(),
          sort: filters.sort,
          visibleCommunityIds,
        }),
        getActiveLobbies({
          sort: 'date',
          visibleCommunityIds,
        }),
      ])
      setActiveLobbies(filteredResponse)
      setCommunityVisibleLobbies(unfilteredCommunityResponse)
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    } finally {
      setIsLoadingLobbies(false)
    }
  }, [user?.accessToken, filters.sport, filters.search, filters.sort, visibleCommunityIds])

  useEffect(() => {
    getSports().then(setAvailableSports).catch(() => {})
  }, [])

  useEffect(() => {
    if (!user?.userId) {
      return
    }
    setLobbyNotificationsTick((value) => value + 1)
    const unsubscribe = subscribeLobbyNotificationsUpdates(() => setLobbyNotificationsTick((value) => value + 1))
    return unsubscribe
  }, [user?.userId])

  useEffect(() => {
    if (!user?.userId) {
      return
    }
    pruneLobbyNotifications({ userId: user.userId, activeLobbies: communityVisibleLobbies })
  }, [user?.userId, communityVisibleLobbies])

  useEffect(() => {
    if (!user?.userId) {
      return
    }
    setInviteTick((value) => value + 1)
    const unsubscribe = subscribeLobbyInvitesUpdates(() => setInviteTick((value) => value + 1))
    return unsubscribe
  }, [user?.userId])

  useEffect(() => {
    if (!user?.userId) {
      return
    }
    setCommunitiesTick((value) => value + 1)
    const unsubscribe = subscribeCommunitiesUpdates(() => setCommunitiesTick((value) => value + 1))
    return unsubscribe
  }, [user?.userId])

  useEffect(() => {
    refreshLobbies()
  }, [refreshLobbies])

  useEffect(() => {
    rememberKnownUsers(
      (activeLobbies ?? []).map((lobby) => ({
        id: lobby.hostId,
        username: lobby.hostUsername,
      })),
    )
  }, [activeLobbies])

  useEffect(() => {
    if (!user?.userId || !user?.accessToken) {
      setProfile(null)
      return
    }

    getUserProfile(user.userId)
      .then((loadedProfile) => {
        setProfile(loadedProfile)
        if (loadedProfile.profilePictureUrl) {
          saveCachedProfilePicture(user.userId, loadedProfile.profilePictureUrl)
        }
        if (loadedProfile.profilePictureUrl !== user.profilePictureUrl) {
          updateUser({ profilePictureUrl: loadedProfile.profilePictureUrl ?? null })
        }
      })
      .catch((loadError) => {
        if (!isSessionExpiredError(loadError.message)) {
          setGlobalError(loadError.message)
        }
      })
  }, [user?.userId, user?.accessToken])

  useEffect(() => {
    const section = searchParams.get('section')
    const nextSection = VALID_SECTIONS.has(section) ? section : 'lobbies'
    setActiveSection((current) => (current === nextSection ? current : nextSection))
  }, [searchParams])

  useEffect(() => {
    setHiddenInviteIds((current) => current.filter((id) => pendingLobbyInvites.some((invite) => invite.id === id)))
  }, [pendingLobbyInvites])

  useEffect(() => {
    setHiddenJoinRequestIds((current) =>
      current.filter((id) => pendingCommunityJoinRequests.some((request) => request.id === id)),
    )
  }, [pendingCommunityJoinRequests])

  useEffect(() => {
    if (!successMessage) {
      return
    }
    const timeoutId = window.setTimeout(() => setSuccessMessage(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [successMessage])

  function handleSelectSection(section) {
    setActiveSection(section)
    if (section === 'lobbies') {
      setSearchParams({})
    } else {
      setSearchParams({ section })
    }
  }

  function handleOpenProfileUser(profileUserId) {
    setActiveSection('profile')
    setQuickProfileUserId(null)
    if (profileUserId) {
      setSearchParams({ section: 'profile', profileUserId: String(profileUserId) })
    } else {
      setSearchParams({ section: 'profile' })
    }
  }

  function handleOpenUserCard(userId) {
    if (!userId) {
      return
    }
    if (user && userId === user.userId) {
      handleOpenProfileUser(null)
      return
    }
    setQuickProfileUserId(userId)
  }

  function handleMessageUser(targetUserId, friendUsername = '') {
    if (!user?.userId || !targetUserId) {
      return
    }

    if (Number(targetUserId) === Number(user.userId)) {
      return
    }

    if (!areFriends(user.userId, targetUserId)) {
      setGlobalError('You can only message friends.')
      return
    }

    const friend = listFriends(user.userId).find(
      (candidate) => String(candidate.friendId) === String(targetUserId),
    )

    setGlobalError('')
    setChatLobbyId(null)
    setChatFriend({
      friendId: Number(targetUserId),
      friendUsername: friendUsername || friend?.friendUsername || 'Friend',
    })
    setIsSocialCollapsed(false)
    setQuickProfileUserId(null)
  }

  function handleCloseFriendChat() {
    setChatFriend(null)
  }

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }))
  }

  function updateForm(field, value) {
    setCreateLobbyForm((current) => ({ ...current, [field]: value }))
  }

  function resetCreateLobbyForm() {
    setCreateLobbyForm({
      sport: '',
      location: '',
      locationLat: null,
      locationLon: null,
      locationPricing: '',
      dateTime: '',
      maxPlayers: 10,
      visibilityScope: 'for-all',
      communityId: '',
      communityName: '',
    })
  }

  function handleCloseCreateLobby() {
    resetCreateLobbyForm()
    setIsCreateLobbyOpen(false)
  }

  function handleToggleCreateLobby() {
    if (isCreateLobbyOpen) {
      setIsCreateLobbyOpen(false)
      return
    }
    resetCreateLobbyForm()
    setIsCreateLobbyOpen(true)
  }

  function handleOpenChat(lobbyId) {
    setChatFriend(null)
    setChatLobbyId(lobbyId ?? null)
    setActiveSection('lobbies')
    if (lobbyId) {
      setSelectedLobbyId(lobbyId)
    }
  }

  async function clearUser() {
    await logout()
    setProfile(null)
    navigate('/')
  }

  async function handleCreateLobby(event) {
    event.preventDefault()
    if (!user) {
      setGlobalError('You must be signed in to create a lobby.')
      return
    }

    setGlobalError('')
    setSuccessMessage('')
    try {
      const normalizedScope = myCommunities.length > 0 ? createLobbyForm.visibilityScope : 'for-all'
      const selectedCommunity = myCommunities.find(
        (community) => String(community.id) === String(createLobbyForm.communityId),
      )
      if (normalizedScope === 'community' && !selectedCommunity) {
        setGlobalError('Select a community for this lobby.')
        return
      }
      await createLobby({
        creatorId: user.userId,
        sport: createLobbyForm.sport,
        location: createLobbyForm.location,
        locationLat: createLobbyForm.locationLat,
        locationLon: createLobbyForm.locationLon,
        dateTime: formatForBackendDateTime(createLobbyForm.dateTime),
        maxPlayers: Number(createLobbyForm.maxPlayers),
        visibilityScope: normalizedScope,
        communityId: normalizedScope === 'community' ? selectedCommunity.id : null,
        communityName: normalizedScope === 'community' ? selectedCommunity.name : null,
      })
      setSuccessMessage('Lobby created successfully.')
      resetCreateLobbyForm()
      setIsCreateLobbyOpen(false)
      await refreshLobbies()
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    }
  }

  async function handleJoin(lobbyId) {
    if (!user) {
      setGlobalError('You must be signed in to join a lobby.')
      return
    }

    setGlobalError('')
    setSuccessMessage('')
    try {
      const updated = await joinLobby(lobbyId, user.userId)
      recordLobbyJoinedNotification({ userId: user.userId, lobby: updated })
      setSuccessMessage('You joined the lobby.')
      await refreshLobbies()
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    }
  }

  async function handleLeave(lobbyId) {
    if (!user) {
      setGlobalError('You must be signed in to leave a lobby.')
      return
    }

    setGlobalError('')
    setSuccessMessage('')
    try {
      const result = await leaveLobby(lobbyId, user.userId)
      clearLobbyNotificationsForLobby({ userId: user.userId, lobbyId })
      setSuccessMessage(
        result?.deleted ? 'Lobby closed — no participants remaining.' : 'You left the lobby.',
      )
      if (selectedLobbyId === lobbyId && result?.deleted) {
        setSelectedLobbyId(null)
      }
      await refreshLobbies()
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    }
  }

  function handleDetailChanged(meta) {
    if (meta?.closed) {
      setSelectedLobbyId(null)
      setSuccessMessage('Lobby closed.')
    }
    refreshLobbies()
  }

  async function handleAcceptLobbyInvite(invite) {
    if (!invite || !user?.userId) {
      return
    }

    setGlobalError('')
    setSuccessMessage('')
    try {
      const updated = await joinLobby(invite.lobbyId, user.userId)
      recordLobbyJoinedNotification({ userId: user.userId, lobby: updated })
      markLobbyInviteAccepted({ inviteId: invite.id, receiverId: user.userId })
      setSuccessMessage('Invite accepted. You joined the lobby.')
      setHiddenInviteIds((current) => current.filter((id) => id !== invite.id))
      await refreshLobbies()
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    }
  }

  function handleDeclineLobbyInvite(invite) {
    if (!invite || !user?.userId) {
      return
    }
    declineLobbyInvite({ inviteId: invite.id, receiverId: user.userId })
    setSuccessMessage('Lobby invite declined.')
    setHiddenInviteIds((current) => current.filter((id) => id !== invite.id))
  }

  function handleViewLobbyFromInvite(invite) {
    if (!invite?.lobbyId) {
      return
    }
    setHiddenInviteIds((current) => (current.includes(invite.id) ? current : [...current, invite.id]))
    setActiveSection('lobbies')
    setSearchParams({})
    setSelectedLobbyId(invite.lobbyId)
    setQuickProfileUserId(null)
  }

  function handleDismissInvitePopup(inviteId) {
    if (!inviteId) {
      return
    }
    setHiddenInviteIds((current) => (current.includes(inviteId) ? current : [...current, inviteId]))
  }

  function handleAcceptCommunityJoinRequest(request) {
    if (!request || !user?.userId) {
      return
    }
    try {
      respondToCommunityJoinRequest({
        requestId: request.id,
        hostUserId: user.userId,
        accept: true,
      })
      setSuccessMessage(`@${request.requesterUsername} joined ${request.communityName}.`)
      setHiddenJoinRequestIds((current) => current.filter((id) => id !== request.id))
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    }
  }

  function handleDeclineCommunityJoinRequest(request) {
    if (!request || !user?.userId) {
      return
    }
    try {
      respondToCommunityJoinRequest({
        requestId: request.id,
        hostUserId: user.userId,
        accept: false,
      })
      setSuccessMessage(`Join request from @${request.requesterUsername} declined.`)
      setHiddenJoinRequestIds((current) => current.filter((id) => id !== request.id))
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    }
  }

  function handleDismissJoinRequestPopup(requestId) {
    if (!requestId) {
      return
    }
    setHiddenJoinRequestIds((current) => (current.includes(requestId) ? current : [...current, requestId]))
  }

  let mainContent
  if (activeSection === 'profile') {
    const profileUserId = searchParams.get('profileUserId')
    mainContent = <ProfilePanel viewedUserId={profileUserId} onOpenOwnProfile={() => handleOpenProfileUser(null)} />
  } else if (activeSection === 'notifications') {
    mainContent = (
      <NotificationsPanel
        user={user}
        invites={pendingLobbyInvites}
        activeLobbies={communityVisibleLobbies}
        onViewLobby={handleViewLobbyFromInvite}
        onAccept={handleAcceptLobbyInvite}
        onDecline={handleDeclineLobbyInvite}
        onOpenLobby={handleOpenChat}
      />
    )
  } else if (activeSection === 'discover-sports') {
    mainContent = <DiscoverSportsPanel availableSports={availableSports} />
  } else if (activeSection === 'communities') {
    mainContent = (
      <CommunitiesPanel
        user={user}
        availableSports={availableSports}
        activeLobbies={communityVisibleLobbies}
        onOpenLobby={handleOpenChat}
        onJoinLobby={handleJoin}
        onLeaveLobby={handleLeave}
      />
    )
  } else if (activeSection === 'friends') {
    mainContent = (
      <FriendsPanel
        user={user}
        profile={profile}
        activeLobbies={activeLobbies}
        onMessageUser={handleMessageUser}
      />
    )
  } else if (activeSection === 'statistics') {
    mainContent = <StatisticsPanel visibleCommunityIds={visibleCommunityIds} />
  } else if (selectedLobbyId) {
    mainContent = (
      <LobbyDetailPanel
        lobbyId={selectedLobbyId}
        user={user}
        fullPage
        onClose={() => setSelectedLobbyId(null)}
        onChanged={handleDetailChanged}
        onOpenUserProfile={handleOpenUserCard}
      />
    )
  } else {
    mainContent = (
      <LobbiesPanel
        user={user}
        canCreateLobby={canCreateLobby}
        userCommunities={myCommunities}
        availableSports={availableSports}
        createLobbyForm={createLobbyForm}
        onUpdateForm={updateForm}
        onCreateLobby={handleCreateLobby}
        isCreateLobbyOpen={isCreateLobbyOpen}
        onToggleCreateLobby={handleToggleCreateLobby}
        onCloseCreateLobby={handleCloseCreateLobby}
        filters={filters}
        onUpdateFilter={updateFilter}
        activeLobbies={activeLobbies}
        isLoadingLobbies={isLoadingLobbies}
        onRefresh={refreshLobbies}
        onJoin={handleJoin}
        onLeave={handleLeave}
        onOpenChat={handleOpenChat}
        onOpenUserProfile={handleOpenUserCard}
      />
    )
  }

  return (
    <div className={`dashboard ${isSocialCollapsed ? 'dashboard--social-collapsed' : ''}`}>
      <DashboardSidebar
        activeSection={activeSection}
        onSelect={handleSelectSection}
        onLogout={clearUser}
        notificationCount={notificationCount}
      />

      <div className="dashboard__main">
        {globalError && <p className="message error dashboard__alert">{globalError}</p>}
        {successMessage && <p className="message success dashboard__alert">{successMessage}</p>}
        {mainContent}
      </div>

      <DashboardSocialPanel
        user={user}
        profile={profile}
        myLobbies={myLobbies}
        activeLobbies={activeLobbies}
        chatLobbyId={chatLobbyId}
        chatFriend={chatFriend}
        onOpenFriendChat={handleMessageUser}
        onCloseFriendChat={handleCloseFriendChat}
        onOpenProfile={() => handleOpenProfileUser(null)}
        onOpenUserProfile={handleOpenUserCard}
        onToggleChat={handleOpenChat}
        onOpenLobby={(lobbyId) => {
          handleSelectSection('lobbies')
          setSelectedLobbyId(lobbyId)
          setChatLobbyId(null)
          setChatFriend(null)
        }}
        onLogout={clearUser}
        isCollapsed={isSocialCollapsed}
        onToggleCollapsed={() => setIsSocialCollapsed((value) => !value)}
      />

      {quickProfileUserId && (
        <UserQuickProfileModal
          user={user}
          targetUserId={quickProfileUserId}
          activeLobbies={activeLobbies}
          onClose={() => setQuickProfileUserId(null)}
          onOpenOwnProfile={() => handleOpenProfileUser(null)}
          onMessage={handleMessageUser}
        />
      )}

      {activeInvitePopup && (
        <LobbyInvitePopup
          invite={activeInvitePopup}
          onDismiss={handleDismissInvitePopup}
          onViewLobby={handleViewLobbyFromInvite}
          onAccept={handleAcceptLobbyInvite}
          onDecline={handleDeclineLobbyInvite}
        />
      )}

      {activeJoinRequestPopup && (
        <CommunityJoinRequestPopup
          request={activeJoinRequestPopup}
          onDismiss={handleDismissJoinRequestPopup}
          onAccept={handleAcceptCommunityJoinRequest}
          onDecline={handleDeclineCommunityJoinRequest}
        />
      )}
    </div>
  )
}

function formatForBackendDateTime(dateTimeValue) {
  if (!dateTimeValue) {
    return ''
  }
  return dateTimeValue.length === 16 ? `${dateTimeValue}:00` : dateTimeValue
}
