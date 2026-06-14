import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { AUTH_EXPIRED_EVENT, logoutUser } from '../sportlinkApi.js'
import { isTokenExpired } from '../utils/tokenUtils.js'
import {
  clearPersistedUser,
  clearRegistrationDraft,
  loadPersistedUser,
  persistUser,
} from '../utils/userStorage.js'
import { heartbeatUser, markUserOffline, markUserOnline } from '../utils/presenceStorage.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadPersistedUser)

  useEffect(() => {
    function handleAuthExpired() {
      const current = loadPersistedUser()
      markUserOffline(current?.userId)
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
    markUserOnline(user.userId)
    if (isTokenExpired(user.accessToken)) {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
      return undefined
    }

    const interval = window.setInterval(() => {
      if (isTokenExpired(user.accessToken)) {
        window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
      } else {
        heartbeatUser(user.userId)
      }
    }, 30_000)

    return () => window.clearInterval(interval)
  }, [user?.accessToken, user?.userId])

  useEffect(() => {
    if (!user?.userId) {
      return undefined
    }
    const handleBeforeUnload = () => {
      markUserOffline(user.userId)
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [user?.userId])

  const value = useMemo(
    () => ({
      user,
      login(nextUser) {
        if (user?.userId && user.userId !== nextUser?.userId) {
          markUserOffline(user.userId)
        }
        persistUser(nextUser)
        markUserOnline(nextUser?.userId)
        setUser(nextUser)
      },
      updateUser(nextUser) {
        const { accessToken, expiresInSeconds, ...rest } = nextUser ?? {}
        const merged = {
          ...(user ?? {}),
          ...rest,
          ...(accessToken != null ? { accessToken } : {}),
          ...(expiresInSeconds != null ? { expiresInSeconds } : {}),
        }
        persistUser(merged)
        if (user?.userId && user.userId !== merged?.userId) {
          markUserOffline(user.userId)
        }
        markUserOnline(merged?.userId)
        setUser(merged)
      },
      resetSession() {
        markUserOffline(user?.userId)
        clearPersistedUser()
        setUser(null)
      },
      async logout() {
        try {
          await logoutUser()
        } catch {
        }
        markUserOffline(user?.userId)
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
