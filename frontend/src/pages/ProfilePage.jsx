import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PasswordField from '../components/PasswordField.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import {
  confirmEmailChange,
  confirmPasswordChange,
  deleteAccount,
  getUserProfile,
  initiateEmailChange,
  initiatePasswordChange,
  updateUsername,
} from '../sportlinkApi.js'
import { isSessionExpiredError } from '../utils/tokenUtils.js'
import { normalizeUsername, validateUsername } from '../utils/usernameValidation.js'

export default function ProfilePage() {
  const navigate = useNavigate()
  const { user, updateUser, logout } = useAuth()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [newUsername, setNewUsername] = useState('')
  const [isSavingUsername, setIsSavingUsername] = useState(false)

  const [passwordFormVisible, setPasswordFormVisible] = useState(false)
  const [passwordCode, setPasswordCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [isPasswordBusy, setIsPasswordBusy] = useState(false)

  const [emailChangeVisible, setEmailChangeVisible] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailChangeCode, setEmailChangeCode] = useState('')
  const [isEmailBusy, setIsEmailBusy] = useState(false)

  const [deleteConfirmUsername, setDeleteConfirmUsername] = useState('')
  const [deleteConfirmPassword, setDeleteConfirmPassword] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (!user?.userId) {
      return
    }
    setNewUsername(user.username ?? '')
    getUserProfile(user.userId)
      .then(setProfile)
      .catch((loadError) => {
        if (!isSessionExpiredError(loadError.message)) {
          setError(loadError.message)
        }
      })
  }, [user?.userId, user?.username])

  const canDelete = user && deleteConfirmUsername === user.username && deleteConfirmPassword.length >= 6

  async function handleUsernameSave(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const usernameError = validateUsername(newUsername)
    if (usernameError) {
      setError(usernameError)
      return
    }

    setIsSavingUsername(true)
    try {
      const response = await updateUsername({
        userId: user.userId,
        username: normalizeUsername(newUsername),
      })
      updateUser(response)
      setSuccess('Username actualizat cu succes.')
    } catch (saveError) {
      if (!isSessionExpiredError(saveError.message)) {
        setError(saveError.message)
      }
    } finally {
      setIsSavingUsername(false)
    }
  }

  async function handleSendPasswordCode() {
    setError('')
    setSuccess('')
    setIsPasswordBusy(true)
    try {
      await initiatePasswordChange(user.userId)
      setPasswordFormVisible(true)
      setSuccess('Cod trimis pe email. Introdu codul si parola noua.')
    } catch (sendError) {
      if (!isSessionExpiredError(sendError.message)) {
        setError(sendError.message)
      }
    } finally {
      setIsPasswordBusy(false)
    }
  }

  async function handleConfirmNewPassword(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (passwordCode.length !== 6) {
      setError('Codul trebuie sa aiba 6 cifre.')
      return
    }

    if (newPassword.length < 6) {
      setError('Parola noua trebuie sa aiba minim 6 caractere.')
      return
    }

    if (newPassword !== confirmNewPassword) {
      setError('Parolele noi nu coincid.')
      return
    }

    setIsPasswordBusy(true)
    try {
      await confirmPasswordChange({
        userId: user.userId,
        code: passwordCode.trim(),
        newPassword,
      })
      setPasswordFormVisible(false)
      setPasswordCode('')
      setNewPassword('')
      setConfirmNewPassword('')
      setSuccess('Parola a fost schimbata cu succes.')
    } catch (changeError) {
      if (!isSessionExpiredError(changeError.message)) {
        setError(changeError.message)
      }
    } finally {
      setIsPasswordBusy(false)
    }
  }

  async function handleSendEmailChangeCode() {
    setError('')
    setSuccess('')
    setIsEmailBusy(true)
    try {
      await initiateEmailChange({ newEmail: newEmail.trim() })
      setEmailChangeVisible(true)
      setSuccess(`Cod trimis la ${newEmail.trim()}. Confirma noul email.`)
    } catch (sendError) {
      if (!isSessionExpiredError(sendError.message)) {
        setError(sendError.message)
      }
    } finally {
      setIsEmailBusy(false)
    }
  }

  async function handleConfirmEmailChange(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (emailChangeCode.length !== 6) {
      setError('Codul trebuie sa aiba 6 cifre.')
      return
    }

    setIsEmailBusy(true)
    try {
      const response = await confirmEmailChange({
        newEmail: newEmail.trim(),
        code: emailChangeCode.trim(),
      })
      updateUser(response)
      setProfile((current) => (current ? { ...current, email: response.email } : current))
      setEmailChangeVisible(false)
      setEmailChangeCode('')
      setSuccess('Email actualizat cu succes.')
    } catch (confirmError) {
      if (!isSessionExpiredError(confirmError.message)) {
        setError(confirmError.message)
      }
    } finally {
      setIsEmailBusy(false)
    }
  }

  async function handleDeleteAccount() {
    if (!canDelete) {
      return
    }

    setError('')
    setSuccess('')
    setIsDeleting(true)
    try {
      await deleteAccount({
        userId: user.userId,
        confirmUsername: deleteConfirmUsername,
        confirmPassword: deleteConfirmPassword,
      })
      await logout()
      navigate('/', { replace: true })
    } catch (deleteError) {
      if (!isSessionExpiredError(deleteError.message)) {
        setError(deleteError.message)
      }
    } finally {
      setIsDeleting(false)
    }
  }

  if (!user) {
    return null
  }

  return (
    <section className="profile-page">
      <h2>Profilul meu</h2>
      {error && <p className="message error">{error}</p>}
      {success && <p className="message success">{success}</p>}

      <div className="card profile-card">
        <h3>Informatii cont</h3>
        <p>
          <strong>Email:</strong> {profile?.email ?? user.email ?? '-'}
        </p>
        <p>
          <strong>Username curent:</strong> {user.username}
        </p>
        {profile?.bio && <p className="profile-bio">{profile.bio}</p>}
      </div>

      <div className="card profile-card">
        <h3>Editeaza username</h3>
        <form onSubmit={handleUsernameSave} className="form">
          <input
            type="text"
            value={newUsername}
            onChange={(event) => setNewUsername(event.target.value.toLowerCase())}
            placeholder="Username nou"
            required
          />
          <button type="submit" disabled={isSavingUsername}>
            {isSavingUsername ? 'Se salveaza...' : 'Salveaza username'}
          </button>
        </form>
      </div>

      <div className="card profile-card">
        <h3>Schimba email</h3>
        <div className="form">
          <input
            type="email"
            placeholder="Email nou"
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
          />
          <button type="button" onClick={handleSendEmailChangeCode} disabled={isEmailBusy || !newEmail}>
            {isEmailBusy ? 'Se trimite...' : 'Trimite cod pe noul email'}
          </button>
        </div>
        {emailChangeVisible && (
          <form onSubmit={handleConfirmEmailChange} className="form">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="Cod 6 cifre"
              value={emailChangeCode}
              onChange={(event) => setEmailChangeCode(event.target.value.replace(/\D/g, ''))}
              required
            />
            <button type="submit" disabled={isEmailBusy}>
              {isEmailBusy ? 'Se confirma...' : 'Confirma email nou'}
            </button>
          </form>
        )}
      </div>

      <div className="card profile-card">
        <h3>Schimba parola</h3>
        {!passwordFormVisible ? (
          <button type="button" onClick={handleSendPasswordCode} disabled={isPasswordBusy}>
            {isPasswordBusy ? 'Se trimite codul...' : 'Trimite cod pe email'}
          </button>
        ) : (
          <form onSubmit={handleConfirmNewPassword} className="form">
            <p className="hint">Introdu codul de pe {profile?.email ?? user.email}, apoi parola noua.</p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="Cod 6 cifre"
              value={passwordCode}
              onChange={(event) => setPasswordCode(event.target.value.replace(/\D/g, ''))}
              required
            />
            <PasswordField
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="Parola noua"
              autoComplete="new-password"
            />
            <PasswordField
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
              placeholder="Confirma parola noua"
              autoComplete="new-password"
            />
            <button type="submit" disabled={isPasswordBusy}>
              {isPasswordBusy ? 'Se salveaza...' : 'Salveaza parola noua'}
            </button>
          </form>
        )}
      </div>

      <div className="card profile-card profile-card--danger">
        <h3>Sterge contul</h3>
        <p className="hint">
          Aceasta actiune este permanenta. Pentru confirmare, scrie username-ul tau:{' '}
          <strong>{user.username}</strong> si parola curenta.
        </p>
        <input
          type="text"
          placeholder={`Scrie "${user.username}" pentru confirmare`}
          value={deleteConfirmUsername}
          onChange={(event) => setDeleteConfirmUsername(event.target.value)}
        />
        <PasswordField
          value={deleteConfirmPassword}
          onChange={(event) => setDeleteConfirmPassword(event.target.value)}
          placeholder="Parola curenta"
          autoComplete="current-password"
        />
        <button
          type="button"
          className="button-danger"
          disabled={!canDelete || isDeleting}
          onClick={handleDeleteAccount}
        >
          {isDeleting ? 'Se sterge...' : 'Sterge contul definitiv'}
        </button>
      </div>
    </section>
  )
}
