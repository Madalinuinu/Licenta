import { createContext, useContext, useMemo, useState } from 'react'
import { clearPersistedUser, loadPersistedUser, persistUser } from '../utils/userStorage.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadPersistedUser)

  const value = useMemo(
    () => ({
      user,
      login(nextUser) {
        persistUser(nextUser)
        setUser(nextUser)
      },
      updateUser(nextUser) {
        persistUser(nextUser)
        setUser(nextUser)
      },
      logout() {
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
