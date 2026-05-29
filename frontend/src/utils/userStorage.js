import { isTokenExpired, markSessionExpired } from './tokenUtils.js'

const USER_KEY = 'sportlink_user'
const REGISTRATION_KEY = 'sportlink_registration'

export function loadPersistedUser() {
  // Keep auth per-tab so different tabs can use different accounts.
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
    return user
  } catch {
    sessionStorage.removeItem(USER_KEY)
    return null
  }
}

export function persistUser(user) {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user))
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
