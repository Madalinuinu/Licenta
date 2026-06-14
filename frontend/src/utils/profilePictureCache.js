const KEY_PREFIX = 'sportlink_profile_picture_'

export function saveCachedProfilePicture(userId, dataUrl) {
  if (!userId) {
    return
  }

  const key = `${KEY_PREFIX}${userId}`
  if (!dataUrl) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
    return
  }

  try {
    localStorage.setItem(key, dataUrl)
    sessionStorage.removeItem(key)
  } catch {
    try {
      sessionStorage.setItem(key, dataUrl)
    } catch {
    }
  }
}

export function loadCachedProfilePicture(userId) {
  if (!userId) {
    return null
  }

  const key = `${KEY_PREFIX}${userId}`
  return localStorage.getItem(key) ?? sessionStorage.getItem(key)
}

export function clearCachedProfilePicture(userId) {
  saveCachedProfilePicture(userId, null)
}
