import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import DashboardSidebar from '../components/dashboard/DashboardSidebar.jsx'
import DashboardSocialPanel from '../components/dashboard/DashboardSocialPanel.jsx'
import CommunitiesPanel from '../components/dashboard/CommunitiesPanel.jsx'
import DiscoverSportsPanel from '../components/dashboard/DiscoverSportsPanel.jsx'
import FriendsPanel from '../components/dashboard/FriendsPanel.jsx'
import LobbiesPanel from '../components/dashboard/LobbiesPanel.jsx'
import ProfilePanel from '../components/dashboard/ProfilePanel.jsx'
import LobbyDetailPanel from '../components/LobbyDetailPanel.jsx'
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

const VALID_SECTIONS = new Set(['lobbies', 'discover-sports', 'communities', 'profile', 'friends'])

export default function HomePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, logout } = useAuth()

  const [activeSection, setActiveSection] = useState(() => {
    const section = searchParams.get('section')
    return VALID_SECTIONS.has(section) ? section : 'lobbies'
  })

  const [profile, setProfile] = useState(null)
  const [activeLobbies, setActiveLobbies] = useState([])
  const [availableSports, setAvailableSports] = useState([])
  const [isLoadingLobbies, setIsLoadingLobbies] = useState(false)
  const [globalError, setGlobalError] = useState('')
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage ?? '')
  const [selectedLobbyId, setSelectedLobbyId] = useState(null)
  const [chatLobbyId, setChatLobbyId] = useState(null)
  const [isSocialCollapsed, setIsSocialCollapsed] = useState(false)
  const [filters, setFilters] = useState({
    sport: '',
    search: '',
    sort: 'date',
  })
  const [createLobbyForm, setCreateLobbyForm] = useState({
    sport: '',
    location: '',
    dateTime: '',
    maxPlayers: 10,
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

  const refreshLobbies = useCallback(async () => {
    if (!user?.accessToken) {
      return
    }
    setIsLoadingLobbies(true)
    setGlobalError('')
    try {
      const response = await getActiveLobbies({
        sport: filters.sport,
        search: filters.search.trim(),
        sort: filters.sort,
      })
      setActiveLobbies(response)
    } catch (error) {
      if (!isSessionExpiredError(error.message)) {
        setGlobalError(error.message)
      }
    } finally {
      setIsLoadingLobbies(false)
    }
  }, [user?.accessToken, filters.sport, filters.search, filters.sort])

  useEffect(() => {
    getSports().then(setAvailableSports).catch(() => {})
  }, [])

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
      .then(setProfile)
      .catch((loadError) => {
        if (!isSessionExpiredError(loadError.message)) {
          setGlobalError(loadError.message)
        }
      })
  }, [user?.userId, user?.accessToken])

  useEffect(() => {
    const section = searchParams.get('section')
    if (VALID_SECTIONS.has(section) && section !== activeSection) {
      setActiveSection(section)
    }
  }, [searchParams, activeSection])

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
    if (profileUserId) {
      setSearchParams({ section: 'profile', profileUserId: String(profileUserId) })
    } else {
      setSearchParams({ section: 'profile' })
    }
  }

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }))
  }

  function updateForm(field, value) {
    setCreateLobbyForm((current) => ({ ...current, [field]: value }))
  }

  function handleOpenChat(lobbyId) {
    setChatLobbyId(null)
    setActiveSection('lobbies')
    setSelectedLobbyId(lobbyId)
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
      await createLobby({
        creatorId: user.userId,
        sport: createLobbyForm.sport,
        location: createLobbyForm.location,
        dateTime: formatForBackendDateTime(createLobbyForm.dateTime),
        maxPlayers: Number(createLobbyForm.maxPlayers),
      })
      setSuccessMessage('Lobby created successfully.')
      setCreateLobbyForm({
        sport: '',
        location: '',
        dateTime: '',
        maxPlayers: 10,
      })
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
      await joinLobby(lobbyId, user.userId)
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

  let mainContent
  if (activeSection === 'profile') {
    const profileUserId = searchParams.get('profileUserId')
    mainContent = <ProfilePanel viewedUserId={profileUserId} onOpenOwnProfile={() => handleOpenProfileUser(null)} />
  } else if (activeSection === 'discover-sports') {
    mainContent = <DiscoverSportsPanel />
  } else if (activeSection === 'communities') {
    mainContent = <CommunitiesPanel />
  } else if (activeSection === 'friends') {
    mainContent = <FriendsPanel user={user} profile={profile} activeLobbies={activeLobbies} />
  } else if (selectedLobbyId) {
    mainContent = (
      <LobbyDetailPanel
        lobbyId={selectedLobbyId}
        user={user}
        fullPage
        onClose={() => setSelectedLobbyId(null)}
        onChanged={handleDetailChanged}
        onOpenUserProfile={handleOpenProfileUser}
      />
    )
  } else {
    mainContent = (
      <LobbiesPanel
        user={user}
        canCreateLobby={canCreateLobby}
        availableSports={availableSports}
        createLobbyForm={createLobbyForm}
        onUpdateForm={updateForm}
        onCreateLobby={handleCreateLobby}
        isCreateLobbyOpen={isCreateLobbyOpen}
        onToggleCreateLobby={() => setIsCreateLobbyOpen((current) => !current)}
        onCloseCreateLobby={() => setIsCreateLobbyOpen(false)}
        filters={filters}
        onUpdateFilter={updateFilter}
        activeLobbies={activeLobbies}
        isLoadingLobbies={isLoadingLobbies}
        onRefresh={refreshLobbies}
        onJoin={handleJoin}
        onLeave={handleLeave}
        onOpenChat={handleOpenChat}
        onOpenUserProfile={handleOpenProfileUser}
      />
    )
  }

  return (
    <div className={`dashboard ${isSocialCollapsed ? 'dashboard--social-collapsed' : ''}`}>
      <DashboardSidebar
        activeSection={activeSection}
        onSelect={handleSelectSection}
        onLogout={clearUser}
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
        onOpenProfile={() => handleOpenProfileUser(null)}
        onOpenUserProfile={handleOpenProfileUser}
        onToggleChat={handleOpenChat}
        onOpenLobby={(lobbyId) => {
          handleSelectSection('lobbies')
          setSelectedLobbyId(lobbyId)
          setChatLobbyId(null)
        }}
        onLogout={clearUser}
        isCollapsed={isSocialCollapsed}
        onToggleCollapsed={() => setIsSocialCollapsed((value) => !value)}
      />
    </div>
  )
}

function formatForBackendDateTime(dateTimeValue) {
  if (!dateTimeValue) {
    return ''
  }
  return dateTimeValue.length === 16 ? `${dateTimeValue}:00` : dateTimeValue
}
