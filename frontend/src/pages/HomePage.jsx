import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import UserProfileCard from '../components/UserProfileCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import {
  createLobby,
  getActiveLobbies,
  getSports,
  getUserProfile,
  joinLobby,
  leaveLobby,
} from '../sportlinkApi.js'
import { lobbyMatchesPreferences } from '../utils/sportLabels.js'

export default function HomePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [profile, setProfile] = useState(null)
  const [activeLobbies, setActiveLobbies] = useState([])
  const [availableSports, setAvailableSports] = useState([])
  const [isLoadingLobbies, setIsLoadingLobbies] = useState(false)
  const [globalError, setGlobalError] = useState('')
  const [successMessage, setSuccessMessage] = useState(location.state?.successMessage ?? '')
  const [createLobbyForm, setCreateLobbyForm] = useState({
    title: '',
    sport: '',
    location: '',
    dateTime: '',
    maxPlayers: 10,
  })

  const canCreateLobby = useMemo(
    () => Boolean(user?.onboardingComplete),
    [user],
  )

  useEffect(() => {
    getSports().then(setAvailableSports).catch(() => {})
    if (user?.accessToken) {
      refreshLobbies()
    }
  }, [user?.accessToken])

  useEffect(() => {
    if (!user?.userId) {
      setProfile(null)
      return
    }

    if (!user?.accessToken) {
      setProfile(null)
      return
    }

    getUserProfile(user.userId)
      .then(setProfile)
      .catch((loadError) => setGlobalError(loadError.message))
  }, [user?.userId, user?.accessToken])

  async function refreshLobbies() {
    setIsLoadingLobbies(true)
    setGlobalError('')
    try {
      const response = await getActiveLobbies()
      setActiveLobbies(response)
    } catch (error) {
      setGlobalError(error.message)
    } finally {
      setIsLoadingLobbies(false)
    }
  }

  function updateForm(field, value) {
    setCreateLobbyForm((current) => ({ ...current, [field]: value }))
  }

  async function clearUser() {
    await logout()
    setProfile(null)
    navigate('/')
  }

  async function handleCreateLobby(event) {
    event.preventDefault()
    if (!user) {
      setGlobalError('Trebuie sa fii autentificat ca sa creezi un lobby.')
      return
    }

    setGlobalError('')
    setSuccessMessage('')
    try {
      await createLobby({
        creatorId: user.userId,
        title: createLobbyForm.title,
        sport: createLobbyForm.sport,
        location: createLobbyForm.location,
        dateTime: formatForBackendDateTime(createLobbyForm.dateTime),
        maxPlayers: Number(createLobbyForm.maxPlayers),
      })
      setSuccessMessage('Lobby creat cu succes.')
      setCreateLobbyForm({
        title: '',
        sport: '',
        location: '',
        dateTime: '',
        maxPlayers: 10,
      })
      await refreshLobbies()
    } catch (error) {
      setGlobalError(error.message)
    }
  }

  async function handleJoin(lobbyId) {
    if (!user) {
      setGlobalError('Trebuie sa fii autentificat ca sa intri intr-un lobby.')
      return
    }

    setGlobalError('')
    setSuccessMessage('')
    try {
      await joinLobby(lobbyId, user.userId)
      setSuccessMessage('Ai intrat in lobby.')
      await refreshLobbies()
    } catch (error) {
      setGlobalError(error.message)
    }
  }

  async function handleLeave(lobbyId) {
    if (!user) {
      setGlobalError('Trebuie sa fii autentificat ca sa iesi dintr-un lobby.')
      return
    }

    setGlobalError('')
    setSuccessMessage('')
    try {
      const result = await leaveLobby(lobbyId, user.userId)
      setSuccessMessage(
        result?.deleted
          ? 'Lobby inchis — nu au mai ramas participanti.'
          : 'Ai iesit din lobby.',
      )
      await refreshLobbies()
    } catch (error) {
      setGlobalError(error.message)
    }
  }

  return (
    <>
      {globalError && <p className="message error">{globalError}</p>}
      {successMessage && <p className="message success">{successMessage}</p>}

      <section className="grid">
        <div className="card">
          <h2>User curent</h2>
          {user ? (
            <UserProfileCard user={user} profile={profile} onLogout={clearUser} />
          ) : (
            <div>
              <p>Niciun user autentificat.</p>
              <p className="hint">
                <Link to="/login">Login</Link> sau <Link to="/register">creeaza cont</Link>
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Create lobby</h2>
        <form onSubmit={handleCreateLobby} className="form form-inline">
          <input
            type="text"
            placeholder="Titlu"
            value={createLobbyForm.title}
            onChange={(event) => updateForm('title', event.target.value)}
            required
            disabled={!canCreateLobby}
          />
          <select
            value={createLobbyForm.sport}
            onChange={(event) => updateForm('sport', event.target.value)}
            required
            disabled={!canCreateLobby}
          >
            <option value="">Sport</option>
            {availableSports.map((sport) => (
              <option key={sport.code} value={sport.displayName}>
                {sport.displayName}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Locatie"
            value={createLobbyForm.location}
            onChange={(event) => updateForm('location', event.target.value)}
            required
            disabled={!canCreateLobby}
          />
          <input
            type="datetime-local"
            value={createLobbyForm.dateTime}
            onChange={(event) => updateForm('dateTime', event.target.value)}
            required
            disabled={!canCreateLobby}
          />
          <input
            type="number"
            min="1"
            value={createLobbyForm.maxPlayers}
            onChange={(event) => updateForm('maxPlayers', event.target.value)}
            required
            disabled={!canCreateLobby}
          />
          <button type="submit" disabled={!canCreateLobby}>
            Create
          </button>
        </form>
      </section>

      <section className="card">
        <div className="section-header">
          <h2>Active lobbies</h2>
          <button type="button" onClick={() => refreshLobbies()} disabled={isLoadingLobbies}>
            {isLoadingLobbies ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
        {activeLobbies.length === 0 && <p>Nu exista lobby-uri active momentan.</p>}
        <ul className="lobby-list">
          {activeLobbies.map((lobby) => {
            const isParticipant = user ? lobby.participantIds.includes(user.userId) : false
            const isHost = user && lobby.hostId === user.userId
            const isRecommended = lobbyMatchesPreferences(lobby.sport, user?.preferredSports ?? [])

            return (
              <li key={lobby.id} className={`lobby-item ${isRecommended ? 'recommended' : ''}`}>
                <div>
                  <h3>
                    {lobby.title}
                    {isHost && <span className="badge badge-host">Host</span>}
                    {isRecommended && <span className="badge">Recomandat</span>}
                  </h3>
                  <p>
                    {lobby.sport} - {lobby.location}
                  </p>
                  <p>Start: {new Date(lobby.dateTime).toLocaleString('ro-RO')}</p>
                  <p>
                    Participanti: {lobby.participantCount}/{lobby.maxPlayers}
                  </p>
                  <p className="hint">
                    Host: <strong>{lobby.hostUsername ?? '—'}</strong>
                  </p>
                </div>
                <div className="lobby-actions">
                  <button
                    type="button"
                    onClick={() => handleJoin(lobby.id)}
                    disabled={!user || isParticipant || lobby.availableSpots < 1}
                  >
                    Join
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLeave(lobby.id)}
                    disabled={!user || !isParticipant}
                  >
                    Leave
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}

function formatForBackendDateTime(dateTimeValue) {
  if (!dateTimeValue) {
    return ''
  }
  return dateTimeValue.length === 16 ? `${dateTimeValue}:00` : dateTimeValue
}
