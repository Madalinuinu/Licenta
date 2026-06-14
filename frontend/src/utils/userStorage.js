import { isTokenExpired, markSessionExpired } from './tokenUtils.js'
import { loadCachedProfilePicture, saveCachedProfilePicture } from './profilePictureCache.js'

const USER_KEY = 'sportlink_user'
const REGISTRATION_KEY = 'sportlink_registration'

function buildPersistedUserPayload(user) {
  const { profilePictureUrl, ...rest } = user ?? {}
  const payload = { ...rest }

  if (profilePictureUrl) {
    payload.hasProfilePicture = true
  } else if (profilePictureUrl === null) {
    payload.hasProfilePicture = false
  }

  return payload
}

export function loadPersistedUser() {
  const persisted = sessionStorage.getItem(USER_KEY)
  if (!persisted) {
    return null
  }

  try {
    const user = JSON.parse(persisted)
    if (user?.accessToken && isTokenExpired(user.accessToken)) {
      sessionStorage.removeItem(USER_KEY)
      markSessionExpired()
      return null
    }

    const cachedPicture = loadCachedProfilePicture(user?.userId)
    if (cachedPicture) {
      user.profilePictureUrl = cachedPicture
    } else if (user?.hasProfilePicture === false) {
      user.profilePictureUrl = null
    }

    return user
  } catch {
    sessionStorage.removeItem(USER_KEY)
    return null
  }
}

export function persistUser(user) {
  if (!user) {
    sessionStorage.removeItem(USER_KEY)
    return
  }

  if (user.profilePictureUrl !== undefined) {
    saveCachedProfilePicture(user.userId, user.profilePictureUrl ?? null)
  }

  const payload = buildPersistedUserPayload(user)

  try {
    sessionStorage.setItem(USER_KEY, JSON.stringify(payload))
  } catch {
    const minimalPayload = {
      userId: user.userId,
      username: user.username,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      onboardingComplete: user.onboardingComplete,
      preferredSports: user.preferredSports,
      accessToken: user.accessToken,
      expiresInSeconds: user.expiresInSeconds,
      hasProfilePicture: Boolean(user.profilePictureUrl),
    }
    sessionStorage.setItem(USER_KEY, JSON.stringify(minimalPayload))
  }
}

export function clearPersistedUser() {
  sessionStorage.removeItem(USER_KEY)
}

export function loadRegistrationDraft() {
  const persisted = sessionStorage.getItem(REGISTRATION_KEY)
  if (!persisted) {
    return null
  }

  try {
    return JSON.parse(persisted)
  } catch {
    sessionStorage.removeItem(REGISTRATION_KEY)
    return null
  }
}

export function saveRegistrationDraft(draft) {
  sessionStorage.setItem(REGISTRATION_KEY, JSON.stringify(draft))
}

export function clearRegistrationDraft() {
  sessionStorage.removeItem(REGISTRATION_KEY)
}
