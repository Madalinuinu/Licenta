import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { AUTH_EXPIRED_EVENT, logoutUser } from '../sportlinkApi.js'
import { isTokenExpired } from '../utils/tokenUtils.js'
import {
  clearPersistedUser,
  clearRegistrationDraft,
  loadPersistedUser,
  persistUser,
} from '../utils/userStorage.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadPersistedUser)

  useEffect(() => {
    function handleAuthExpired() {
      clearPersistedUser()
      clearRegistrationDraft()
      setUser(null)
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired)
  }, [])

  useEffect(() => {
    if (!user?.accessToken) {
      return undefined
    }
    if (isTokenExpired(user.accessToken)) {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
      return undefined
    }

    const interval = window.setInterval(() => {
      if (isTokenExpired(user.accessToken)) {
        window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
      }
    }, 30_000)

    return () => window.clearInterval(interval)
  }, [user?.accessToken])

  const value = useMemo(
    () => ({
      user,
      login(nextUser) {
        persistUser(nextUser)
        setUser(nextUser)
      },
      updateUser(nextUser) {
        const merged = { ...(user ?? {}), ...nextUser }
        persistUser(merged)
        setUser(merged)
      },
      resetSession() {
        clearPersistedUser()
        setUser(null)
      },
      async logout() {
        try {
          await logoutUser()
        } catch {
          // Clear local session even if server logout fails.
        }
        clearPersistedUser()
        setUser(null)
      },
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
