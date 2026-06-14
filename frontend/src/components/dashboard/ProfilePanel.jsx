import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PasswordField from '../PasswordField.jsx'
import ProfileAvatar from '../ProfileAvatar.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import {
  acceptFriendRequest,
  blockUser,
  declineFriendRequest,
  getPendingRelationship,
  listFriends,
  removeFriend,
  sendFriendRequest,
  subscribeSocialUpdates,
  unblockUser,
} from '../../utils/friendRequestsStorage.js'
import {
  checkUsernameAvailable,
  confirmEmailChange,
  confirmPasswordChange,
  deleteAccount,
  getUserProfile,
  getUserPublicSummary,
  initiateEmailChange,
  initiatePasswordChange,
  updateUsername,
} from '../../sportlinkApi.js'
import { isSessionExpiredError } from '../../utils/tokenUtils.js'
import { normalizeUsername, validateUsername } from '../../utils/usernameValidation.js'
import { listKnownUsers } from '../../utils/knownUsersStorage.js'

function buildFallbackPublicProfile(userId, username = '') {
  const normalizedId = Number(userId)
  if (!Number.isInteger(normalizedId) || normalizedId <= 0) {
    return null
  }

  const knownUser = listKnownUsers().find((candidate) => Number(candidate.id) === normalizedId)
  const resolvedUsername = username || knownUser?.username || ''

  if (!resolvedUsername) {
    return null
  }

  return {
    userId: normalizedId,
    username: resolvedUsername,
    name: resolvedUsername,
    profilePictureUrl: null,
  }
}

export default function ProfilePanel({
  viewedUserId = null,
  viewedFriendUsername = '',
  onOpenOwnProfile,
  onBack,
  backLabel = 'Back',
  onMessage,
}) {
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
  const [usernameStatus, setUsernameStatus] = useState({ checking: false, available: null, message: '' })

  const normalizedCurrentUsername = normalizeUsername(user?.username ?? '')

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
  const [socialTick, setSocialTick] = useState(0)

  useEffect(() => {
    return subscribeSocialUpdates(() => setSocialTick((value) => value + 1))
  }, [])

  useEffect(() => {
    if (!targetUserId || !Number.isInteger(targetUserId) || targetUserId <= 0) {
      setProfile(null)
      setError('Could not open this profile.')
      return
    }

    setError('')
    if (isViewingOwnProfile) {
      setNewUsername(user?.username ?? '')
    }

    const fallbackUsername =
      viewedFriendUsername ||
      listFriends(user?.userId).find((friend) => Number(friend.friendId) === targetUserId)?.friendUsername ||
      ''

    const loadProfile = isViewingOwnProfile
      ? getUserProfile(targetUserId)
      : getUserPublicSummary(targetUserId)

    loadProfile
      .then(setProfile)
      .catch((loadError) => {
        const message = loadError?.message ?? ''
        const isPublicProfileRestriction =
          !isViewingOwnProfile && message.toLowerCase().includes('you can only access your own account')

        if (isPublicProfileRestriction) {
          return
        }

        if (!isViewingOwnProfile) {
          const fallbackProfile = buildFallbackPublicProfile(targetUserId, fallbackUsername)
          if (fallbackProfile) {
            setProfile(fallbackProfile)
            if (message.toLowerCase().includes('user not found')) {
              setError('This player no longer exists. Showing saved username only.')
            } else {
              setError('')
            }
            return
          }
        }

        if (!isSessionExpiredError(message)) {
          setError(message || 'Could not load player profile.')
        }
      })
  }, [targetUserId, isViewingOwnProfile, user?.username, user?.userId, viewedFriendUsername])

  useEffect(() => {
    if (!isViewingOwnProfile) {
      return undefined
    }

    const usernameError = validateUsername(newUsername)
    if (!newUsername || usernameError) {
      setUsernameStatus({ checking: false, available: null, message: usernameError ?? '' })
      return undefined
    }

    const normalizedNewUsername = normalizeUsername(newUsername)
    if (normalizedCurrentUsername && normalizedNewUsername === normalizedCurrentUsername) {
      setUsernameStatus({ checking: false, available: true, message: 'This is your current username.' })
      return undefined
    }

    const timer = window.setTimeout(async () => {
      setUsernameStatus({ checking: true, available: null, message: '' })
      try {
        const response = await checkUsernameAvailable(normalizedNewUsername)
        setUsernameStatus({
          checking: false,
          available: response.available,
          message: response.message ?? '',
        })
      } catch {
        setUsernameStatus({ checking: false, available: null, message: '' })
      }
    }, 400)

    return () => window.clearTimeout(timer)
  }, [isViewingOwnProfile, newUsername, normalizedCurrentUsername])

  useEffect(() => {
    if (!success) {
      return
    }
    const timeoutId = window.setTimeout(() => setSuccess(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [success])

  const canDelete = user && deleteConfirmUsername === user.username && deleteConfirmPassword.length >= 6
  const normalizedNewUsername = normalizeUsername(newUsername)
  const isUsernameUnchanged =
    normalizedCurrentUsername && normalizedNewUsername === normalizedCurrentUsername
  const canSaveUsername =
    !isSavingUsername &&
    !usernameStatus.checking &&
    !validateUsername(newUsername) &&
    (isUsernameUnchanged || usernameStatus.available === true)

  function handleProfilePictureUpdated(response) {
    updateUser(response)
    setProfile((current) =>
      current ? { ...current, profilePictureUrl: response.profilePictureUrl ?? null } : current,
    )
    setSuccess('Profile picture updated.')
    setError('')
  }

  async function handleUsernameSave(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const usernameError = validateUsername(newUsername)
    if (usernameError) {
      setError(usernameError)
      return
    }

    if (!isUsernameUnchanged && usernameStatus.available === false) {
      setError(usernameStatus.message || 'This username is not available.')
      return
    }

    if (isUsernameUnchanged) {
      setSuccess('This is already your username.')
      return
    }

    setIsSavingUsername(true)
    try {
      const response = await updateUsername({
        userId: user.userId,
        username: normalizedNewUsername,
      })
      updateUser(response)
      setProfile((current) => (current ? { ...current, username: response.username } : current))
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

  const publicRelation = useMemo(
    () => {
      if (!user?.userId || !targetUserId || isViewingOwnProfile) {
        return null
      }
      return getPendingRelationship({
        currentUserId: user.userId,
        otherUserId: targetUserId,
      })
    },
    [user?.userId, targetUserId, isViewingOwnProfile, socialTick],
  )

  if (!user) {
    return null
  }

  if (!isViewingOwnProfile) {
    const relation = publicRelation ?? {
      isFriend: false,
      incomingPending: false,
      outgoingPending: false,
      blockedByMe: false,
      blockedByOther: false,
      isBlocked: false,
    }

    return (
      <div className="dashboard-panel profile-page">
        {onBack ? (
          <div className="dashboard-panel__back-row">
            <button type="button" className="button-secondary dashboard-panel__back-btn" onClick={onBack}>
              ← {backLabel}
            </button>
          </div>
        ) : (
          <header className="dashboard-panel__header">
            <h2>Profile</h2>
            <p className="dashboard-panel__subtitle">Public profile details.</p>
          </header>
        )}

        {error && <p className="message error">{error}</p>}

        <div className="card profile-card">
          <div className="profile-identity">
            <ProfileAvatar
              name={profile?.name || profile?.username}
              profilePictureUrl={profile?.profilePictureUrl}
              size="md"
            />
            <div>
              <p className="profile-identity__name">{profile?.name || profile?.username || '-'}</p>
              <p className="profile-identity__username">@{profile?.username ?? '-'}</p>
            </div>
          </div>
          <p>
            <strong>Username:</strong> @{profile?.username ?? '-'}
          </p>
          {profile?.bio && <p className="profile-bio">{profile.bio}</p>}

          {targetUserId && profile?.username && (
            <div className="friends-search-actions" style={{ marginTop: 12 }}>
              {relation.isFriend && <span className="badge">Friend</span>}
              {relation.blockedByMe && <span className="badge badge-muted">Blocked</span>}
              {relation.blockedByOther && !relation.blockedByMe && (
                <span className="badge badge-muted">Unavailable</span>
              )}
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
              {relation.isFriend && (
                <>
                  <button
                    type="button"
                    className="button-secondary button-small"
                    onClick={() => onMessage?.(targetUserId, profile.username)}
                  >
                    Message
                  </button>
                  <button
                    type="button"
                    className="button-secondary button-small"
                    onClick={() => removeFriend({ userId: user.userId, friendId: targetUserId })}
                  >
                    Remove friend
                  </button>
                  <button
                    type="button"
                    className="button-danger button-small"
                    onClick={() =>
                      blockUser({
                        blockerId: user.userId,
                        blockerUsername: user.username,
                        blockedId: targetUserId,
                        blockedUsername: profile.username,
                      })
                    }
                  >
                    Block
                  </button>
                </>
              )}
              {!relation.isFriend &&
                !relation.outgoingPending &&
                !relation.incomingPending &&
                !relation.isBlocked && (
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
              {relation.blockedByMe && (
                <button
                  type="button"
                  className="button-secondary button-small"
                  onClick={() => unblockUser({ blockerId: user.userId, blockedId: targetUserId })}
                >
                  Unblock
                </button>
              )}
            </div>
          )}
        </div>

        {!onBack && (
          <div className="card profile-card">
            <button type="button" className="button-secondary" onClick={() => onOpenOwnProfile?.()}>
              Back to my profile
            </button>
          </div>
        )}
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

      <div className="card profile-card profile-card--identity">
        <div className="profile-identity">
          <ProfileAvatar
            name={user.name || user.username}
            profilePictureUrl={user.profilePictureUrl ?? profile?.profilePictureUrl}
            userId={user.userId}
            editable
            showRemove
            size="lg"
            onUpdated={handleProfilePictureUpdated}
            onError={setError}
          />
          <div>
            <p className="profile-identity__name">{user.name || user.username}</p>
            <p className="profile-identity__username">@{user.username}</p>
            <p className="profile-identity__hint">Click the photo to upload a new profile picture.</p>
          </div>
        </div>
      </div>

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
            autoComplete="username"
          />
          {newUsername && (
            <p
              className={
                usernameStatus.checking
                  ? 'hint'
                  : usernameStatus.available
                    ? 'message success'
                    : usernameStatus.available === false
                      ? 'message error'
                      : usernameStatus.message
                        ? 'message error'
                        : 'hint'
              }
            >
              {usernameStatus.checking
                ? 'Checking username...'
                : usernameStatus.available === true
                  ? usernameStatus.message || 'Username available'
                  : usernameStatus.available === false
                    ? usernameStatus.message || 'Username unavailable'
                    : usernameStatus.message}
            </p>
          )}
          <button type="submit" disabled={!canSaveUsername}>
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
        <div className="profile-delete">
          <div className="profile-delete__header">
            <h3>Delete account</h3>
            <p className="profile-delete__warning">
              This action is permanent and cannot be undone. All your data will be removed from SportLink.
            </p>
          </div>

          <div className="profile-delete__form">
            <label className="profile-delete__field">
              <span className="profile-delete__label">Confirm username</span>
              <span className="profile-delete__hint">
                Type <strong>{user.username}</strong> to confirm
              </span>
              <input
                type="text"
                placeholder={user.username}
                value={deleteConfirmUsername}
                onChange={(event) => setDeleteConfirmUsername(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </label>

            <div className="profile-delete__field">
              <span className="profile-delete__label">Current password</span>
              <PasswordField
                variant="signin"
                value={deleteConfirmPassword}
                onChange={(event) => setDeleteConfirmPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
              />
            </div>

            <button
              type="button"
              className="button-danger profile-delete__button"
              disabled={!canDelete || isDeleting}
              onClick={handleDeleteAccount}
            >
              {isDeleting ? 'Deleting...' : 'Delete account permanently'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
