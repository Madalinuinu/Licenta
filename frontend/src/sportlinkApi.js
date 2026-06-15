import { isAuthRelatedForbidden, markSessionExpired } from './utils/tokenUtils.js'
import { clearPersistedUser, clearRegistrationDraft, loadPersistedUser } from './utils/userStorage.js'

export const AUTH_EXPIRED_EVENT = 'sportlink:auth-expired'
export const SESSION_EXPIRED_MESSAGE = 'Session expired. Please sign in again.'

export function notifyAuthExpired() {
  clearPersistedUser()
  clearRegistrationDraft()
  markSessionExpired()
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
}

function handleAuthErrorResponse(response, payload) {
  if (response.status === 401 || (response.status === 403 && isAuthRelatedForbidden(payload))) {
    notifyAuthExpired()
    throw new Error(SESSION_EXPIRED_MESSAGE)
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'

function buildHeaders(extraHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  }

  const token = loadPersistedUser()?.accessToken
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: buildHeaders(options.headers),
      ...options,
    })
  } catch {
    throw new Error(
      'Could not reach the server. Make sure the backend is running (port 8080) and restart the app.',
    )
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    handleAuthErrorResponse(response, payload)
    throw new Error(extractApiError(payload, response.status))
  }

  return payload
}

function extractApiError(payload, status) {
  if (!payload) {
    return `Server error (${status}).`
  }

  if (payload.fieldErrors && typeof payload.fieldErrors === 'object') {
    return Object.entries(payload.fieldErrors)
      .map(([field, message]) => `${field}: ${message}`)
      .join(' | ')
  }

  return payload.message || payload.error || `Server error (${status}).`
}

async function parseJsonSafe(response) {
  const text = await response.text()
  if (!text) {
    return null
  }

  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function registerInit(payload) {
  return request('/api/auth/register/init', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function verifyEmail(payload) {
  return request('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function resendVerificationCode(payload) {
  return request('/api/auth/resend-code', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function completeOnboarding(payload) {
  return request('/api/auth/onboarding/sports', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function loginUser(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function loginWithGoogle(payload) {
  return request('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function logoutUser() {
  return request('/api/auth/logout', { method: 'POST' })
}

export function checkUsernameAvailable(username) {
  const query = encodeURIComponent(username)
  return request(`/api/auth/username-available?username=${query}`)
}

export function forgotPasswordInit(payload) {
  return request('/api/auth/forgot-password/init', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function forgotPasswordConfirm(payload) {
  return request('/api/auth/forgot-password/confirm', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function getSports() {
  return request('/api/sports').then(sanitizeSportsCatalog)
}

export function getUserProfile(userId) {
  return request(`/api/users/${userId}/profile`)
}

export function updateUsername(payload) {
  return request('/api/users/username', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function updateProfilePicture(payload) {
  return request('/api/users/profile-picture', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function getUserPublicSummary(userId) {
  const normalizedId = Number(userId)
  if (!Number.isInteger(normalizedId) || normalizedId <= 0) {
    return Promise.reject(new Error('Invalid user id.'))
  }
  return request(`/api/users/${normalizedId}/summary`)
}

export function initiatePasswordChange(userId) {
  return request(`/api/users/${userId}/password-change/init`, {
    method: 'POST',
  })
}

export function confirmPasswordChange(payload) {
  return request('/api/users/password-change/confirm', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function initiateEmailChange(payload) {
  return request('/api/users/email-change/init', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function confirmEmailChange(payload) {
  return request('/api/users/email-change/confirm', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function deleteAccount(payload) {
  return request('/api/users/account', {
    method: 'DELETE',
    body: JSON.stringify(payload),
  })
}

export function getActiveLobbies({ sport = '', search = '', sort = 'date', visibleCommunityIds = [] } = {}) {
  const params = new URLSearchParams()
  if (sport) {
    params.set('sport', sport)
  }
  if (search) {
    params.set('search', search)
  }
  if (sort) {
    params.set('sort', sort)
  }
  for (const communityId of visibleCommunityIds ?? []) {
    if (!communityId) {
      continue
    }
    params.append('communityId', String(communityId))
  }
  const query = params.toString()
  return request(`/api/lobbies/active${query ? `?${query}` : ''}`)
}

export function getLobbyStats({ visibleCommunityIds = [] } = {}) {
  const params = new URLSearchParams()
  for (const communityId of visibleCommunityIds ?? []) {
    if (!communityId) {
      continue
    }
    params.append('communityId', String(communityId))
  }
  const query = params.toString()
  return request(`/api/stats/lobbies${query ? `?${query}` : ''}`)
}

export function getLobby(lobbyId) {
  return request(`/api/lobbies/${lobbyId}`)
}

const ALLOWED_SPORT_CODES = [
  'FOOTBALL',
  'BASKETBALL',
  'TENNIS',
  'VOLLEYBALL',
  'RUNNING',
  'SWIMMING',
  'WORKOUT',
  'GYM',
  'CLIMBING',
]

const FALLBACK_SPORT_LABELS = {
  FOOTBALL: 'Football',
  BASKETBALL: 'Basketball',
  TENNIS: 'Tennis',
  VOLLEYBALL: 'Volleyball',
  RUNNING: 'Running',
  SWIMMING: 'Swimming',
  WORKOUT: 'Workout',
  GYM: 'Gym',
  CLIMBING: 'Climbing',
}

function sanitizeSportsCatalog(sports) {
  const byCode = new Map()

  for (const item of Array.isArray(sports) ? sports : []) {
    const code = String(item?.code ?? '').toUpperCase()
    if (!ALLOWED_SPORT_CODES.includes(code)) {
      continue
    }
    byCode.set(code, {
      code,
      displayName: item?.displayName || FALLBACK_SPORT_LABELS[code] || code,
    })
  }

  for (const code of ALLOWED_SPORT_CODES) {
    if (!byCode.has(code)) {
      byCode.set(code, {
        code,
        displayName: FALLBACK_SPORT_LABELS[code] || code,
      })
    }
  }

  return Array.from(byCode.values())
}

export function updateLobby(lobbyId, payload) {
  return request(`/api/lobbies/${lobbyId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export async function closeLobby(lobbyId) {
  return request(`/api/lobbies/${lobbyId}`, { method: 'DELETE' })
}

export async function kickParticipant(lobbyId, targetUserId) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/api/lobbies/${lobbyId}/kick`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({ targetUserId }),
    })
  } catch {
    throw new Error(
      'Could not reach the server. Make sure the backend is running (port 8080) and restart the app.',
    )
  }

  if (response.status === 204) {
    return { deleted: true }
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    handleAuthErrorResponse(response, payload)
    throw new Error(extractApiError(payload, response.status))
  }

  return payload
}

export function createLobby(payload) {
  return request('/api/lobbies', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function joinLobby(lobbyId, userId) {
  return request(`/api/lobbies/${lobbyId}/join`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  })
}

export async function leaveLobby(lobbyId, userId) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/api/lobbies/${lobbyId}/leave`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({ userId }),
    })
  } catch {
    throw new Error(
      'Could not reach the server. Make sure the backend is running (port 8080) and restart the app.',
    )
  }

  if (response.status === 204) {
    return { deleted: true }
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    handleAuthErrorResponse(response, payload)
    throw new Error(extractApiError(payload, response.status))
  }

  return payload
}
