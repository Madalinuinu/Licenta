import { loadPersistedUser } from './utils/userStorage.js'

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
      'Nu s-a putut contacta serverul. Verifica ca backend-ul ruleaza (port 8080) si reporneste aplicatia.',
    )
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Sesiune expirata. Te rugam sa te autentifici din nou.')
    }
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
  return request('/api/sports')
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

export function getActiveLobbies() {
  return request('/api/lobbies/active')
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
      'Nu s-a putut contacta serverul. Verifica ca backend-ul ruleaza (port 8080) si reporneste aplicatia.',
    )
  }

  if (response.status === 204) {
    return { deleted: true }
  }

  const payload = await parseJsonSafe(response)
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Sesiune expirata. Te rugam sa te autentifici din nou.')
    }
    throw new Error(extractApiError(payload, response.status))
  }

  return payload
}
