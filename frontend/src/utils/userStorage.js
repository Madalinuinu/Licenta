import { isTokenExpired, markSessionExpired } from './tokenUtils.js'

const USER_KEY = 'sportlink_user'
const REGISTRATION_KEY = 'sportlink_registration'

export function loadPersistedUser() {
  const persisted = localStorage.getItem(USER_KEY)
  if (!persisted) {
    return null
  }

  try {
    const user = JSON.parse(persisted)
    if (user?.accessToken && isTokenExpired(user.accessToken)) {
      localStorage.removeItem(USER_KEY)
      markSessionExpired()
      return null
    }
    return user
  } catch {
    localStorage.removeItem(USER_KEY)
    return null
  }
}

export function persistUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearPersistedUser() {
  localStorage.removeItem(USER_KEY)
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
