export const SESSION_EXPIRED_FLAG = 'sportlink_session_expired'

export function isTokenExpired(accessToken) {
  if (!accessToken) {
    return true
  }

  try {
    const payloadPart = accessToken.split('.')[1]
    if (!payloadPart) {
      return true
    }
    const payload = JSON.parse(atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/')))
    if (!payload.exp) {
      return false
    }
    return payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

export function isAuthRelatedForbidden(payload) {
  if (!payload?.message) {
    return true
  }
  const message = payload.message.toLowerCase()
  return message.includes('authentication required') || message.includes('access denied')
}

export function markSessionExpired() {
  sessionStorage.setItem(SESSION_EXPIRED_FLAG, '1')
}

export function consumeSessionExpiredFlag() {
  const expired = sessionStorage.getItem(SESSION_EXPIRED_FLAG) === '1'
  if (expired) {
    sessionStorage.removeItem(SESSION_EXPIRED_FLAG)
  }
  return expired
}

export function isSessionExpiredError(message) {
  return typeof message === 'string' && message.toLowerCase().includes('sesiune expirata')
}
