import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PasswordField from '../PasswordField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import {
  acceptFriendRequest,
  declineFriendRequest,
  getPendingRelationship,
  sendFriendRequest,
} from '../../utils/friendRequestsStorage.js'
import {
  confirmEmailChange,
  confirmPasswordChange,
  deleteAccount,
  getUserProfile,
  initiateEmailChange,
  initiatePasswordChange,
  updateUsername,
} from '../../sportlinkApi.js'
import { isSessionExpiredError } from '../../utils/tokenUtils.js'
import { normalizeUsername, validateUsername } from '../../utils/usernameValidation.js'

export default function ProfilePanel({ viewedUserId = null, onOpenOwnProfile }) {
  const navigate = useNavigate()
  const { user, updateUser, logout } = useAuth()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const normalizedViewedUserId = viewedUserId ? Number(viewedUserId) : null
  const targetUserId = normalizedViewedUserId ?? user?.userId
  const isViewingOwnProfile = !normalizedViewedUserId || normalizedViewedUserId === user?.userId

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
    if (!targetUserId) {
      return
    }
    setError('')
    if (isViewingOwnProfile) {
      setNewUsername(user?.username ?? '')
    }
    getUserProfile(targetUserId)
      .then(setProfile)
      .catch((loadError) => {
        const message = loadError?.message ?? ''
        const isPublicProfileRestriction =
          !isViewingOwnProfile && message.toLowerCase().includes('you can only access your own account')

        if (isPublicProfileRestriction) {
          return
        }

        if (!isSessionExpiredError(message)) {
          setError(loadError.message)
        }
      })
  }, [targetUserId, isViewingOwnProfile, user?.username])

  useEffect(() => {
    if (!success) {
      return
    }
    const timeoutId = window.setTimeout(() => setSuccess(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [success])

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
      setSuccess('Username updated successfully.')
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
      setSuccess('Code sent to your email. Enter the code and your new password.')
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
      setError('The code must be 6 digits.')
      return
    }

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }

    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.')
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
      setSuccess('Password changed successfully.')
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
      setSuccess(`Code sent to ${newEmail.trim()}. Confirm your new email.`)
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
      setError('The code must be 6 digits.')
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
      setSuccess('Email updated successfully.')
    } catch (confirmError) {
      if (!isSessionExpiredError(confirmError.message)) {
        setError(confirmError.message)
      }
    } finally {
      setIsEmailBusy(false)
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/', { replace: true })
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

  if (!isViewingOwnProfile) {
    const relation = getPendingRelationship({
      currentUserId: user?.userId,
      otherUserId: targetUserId,
    })

    return (
      <div className="dashboard-panel profile-page">
        <header className="dashboard-panel__header">
          <h2>Profile</h2>
          <p className="dashboard-panel__subtitle">Public profile details.</p>
        </header>

        {error && <p className="message error">{error}</p>}

        <div className="card profile-card">
          <h3>Account info</h3>
          <p>
            <strong>Username:</strong> {profile?.username ?? '-'}
          </p>
          <p>
            <strong>Email:</strong> {profile?.email ?? '-'}
          </p>
          {profile?.bio && <p className="profile-bio">{profile.bio}</p>}

          {targetUserId && profile?.username && (
            <div className="friends-search-actions" style={{ marginTop: 12 }}>
              {relation.isFriend && <span className="badge">Friend</span>}
              {relation.outgoingPending && <span className="badge badge-muted">Requested</span>}
              {relation.incomingPending && (
                <>
                  <button
                    type="button"
                    className="button-secondary button-small"
                    onClick={() => acceptFriendRequest({ senderId: targetUserId, receiverId: user.userId })}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="button-danger button-small"
                    onClick={() => declineFriendRequest({ senderId: targetUserId, receiverId: user.userId })}
                  >
                    Decline
                  </button>
                </>
              )}
              {!relation.isFriend && !relation.outgoingPending && !relation.incomingPending && (
                <button
                  type="button"
                  className="button-secondary button-small"
                  onClick={() =>
                    sendFriendRequest({
                      senderId: user.userId,
                      senderUsername: user.username,
                      receiverId: targetUserId,
                      receiverUsername: profile.username,
                    })
                  }
                >
                  Add friend
                </button>
              )}
            </div>
          )}
        </div>

        <div className="card profile-card">
          <button type="button" className="button-secondary" onClick={() => onOpenOwnProfile?.()}>
            Back to my profile
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-panel profile-page">
      <header className="dashboard-panel__header">
        <h2>Profile</h2>
        <p className="dashboard-panel__subtitle">Manage your account settings and security.</p>
      </header>

      {error && <p className="message error">{error}</p>}
      {success && <p className="message success">{success}</p>}

      <div className="card profile-card">
        <h3>Account info</h3>
        <p>
          <strong>Email:</strong> {profile?.email ?? user.email ?? '-'}
        </p>
        <p>
          <strong>Username:</strong> {user.username}
        </p>
        {profile?.bio && <p className="profile-bio">{profile.bio}</p>}
      </div>

      <div className="card profile-card profile-card--logout">
        <button type="button" className="dashboard-logout-btn" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <div className="card profile-card">
        <h3>Edit username</h3>
        <form onSubmit={handleUsernameSave} className="form">
          <input
            type="text"
            value={newUsername}
            onChange={(event) => setNewUsername(event.target.value.toLowerCase())}
            placeholder="New username"
            required
          />
          <button type="submit" disabled={isSavingUsername}>
            {isSavingUsername ? 'Saving...' : 'Save username'}
          </button>
        </form>
      </div>

      <div className="card profile-card">
        <h3>Change email</h3>
        <div className="form">
          <input
            type="email"
            placeholder="New email"
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
          />
          <button type="button" onClick={handleSendEmailChangeCode} disabled={isEmailBusy || !newEmail}>
            {isEmailBusy ? 'Sending...' : 'Send code to new email'}
          </button>
        </div>
        {emailChangeVisible && (
          <form onSubmit={handleConfirmEmailChange} className="form">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              value={emailChangeCode}
              onChange={(event) => setEmailChangeCode(event.target.value.replace(/\D/g, ''))}
              required
            />
            <button type="submit" disabled={isEmailBusy}>
              {isEmailBusy ? 'Confirming...' : 'Confirm new email'}
            </button>
          </form>
        )}
      </div>

      <div className="card profile-card">
        <h3>Change password</h3>
        {!passwordFormVisible ? (
          <button type="button" onClick={handleSendPasswordCode} disabled={isPasswordBusy}>
            {isPasswordBusy ? 'Sending code...' : 'Send code to email'}
          </button>
        ) : (
          <form onSubmit={handleConfirmNewPassword} className="form">
            <p className="hint">Enter the code sent to {profile?.email ?? user.email}, then your new password.</p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              value={passwordCode}
              onChange={(event) => setPasswordCode(event.target.value.replace(/\D/g, ''))}
              required
            />
            <PasswordField
              variant="signin"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="New password"
              autoComplete="new-password"
            />
            <PasswordField
              variant="signin"
              value={confirmNewPassword}
              onChange={(event) => setConfirmNewPassword(event.target.value)}
              placeholder="Confirm new password"
              autoComplete="new-password"
            />
            <button type="submit" disabled={isPasswordBusy}>
              {isPasswordBusy ? 'Saving...' : 'Save new password'}
            </button>
          </form>
        )}
      </div>

      <div className="card profile-card profile-card--danger">
        <h3>Delete account</h3>
        <p className="hint">
          This action is permanent. Type your username <strong>{user.username}</strong> and your current password to
          confirm.
        </p>
        <input
          type="text"
          placeholder={`Type "${user.username}" to confirm`}
          value={deleteConfirmUsername}
          onChange={(event) => setDeleteConfirmUsername(event.target.value)}
        />
        <PasswordField
          variant="signin"
          value={deleteConfirmPassword}
          onChange={(event) => setDeleteConfirmPassword(event.target.value)}
          placeholder="Current password"
          autoComplete="current-password"
        />
        <button
          type="button"
          className="button-danger"
          disabled={!canDelete || isDeleting}
          onClick={handleDeleteAccount}
        >
          {isDeleting ? 'Deleting...' : 'Delete account permanently'}
        </button>
      </div>
    </div>
  )
}
