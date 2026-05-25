import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { loginWithGoogle } from '../sportlinkApi.js'
import { saveRegistrationDraft } from '../utils/userStorage.js'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

export function useGoogleAuth({ rememberMe = false } = {}) {
  const navigate = useNavigate()
  const { login, resetSession } = useAuth()

  const completeAuth = useCallback(
    async (response) => {
      if (!response.onboardingComplete) {
        resetSession()
        saveRegistrationDraft({
          userId: response.userId ?? undefined,
          email: response.email ?? '',
          username: response.username ?? '',
          emailVerified: response.emailVerified ?? true,
          fromGoogle: true,
        })
        navigate('/register?step=account', { replace: true })
        return
      }

      login(response)
      navigate('/home')
    },
    [login, navigate, resetSession],
  )

  const handleGoogleCredential = useCallback(
    async (googleResponse) => {
      try {
        const response = await loginWithGoogle({
          idToken: googleResponse.credential,
          rememberMe,
        })
        await completeAuth(response)
      } catch (error) {
        console.error('Google sign-in failed:', error)
        throw error
      }
    },
    [completeAuth, rememberMe],
  )

  const mountGoogleButton = useCallback(
    (element, width) => {
      if (!GOOGLE_CLIENT_ID || !element || !window.google?.accounts?.id) {
        return false
      }

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential,
      })

      element.innerHTML = ''
      window.google.accounts.id.renderButton(element, {
        type: 'standard',
        theme: 'filled_blue',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: width || element.offsetWidth || 360,
      })
      return true
    },
    [handleGoogleCredential],
  )

  return {
    googleClientId: GOOGLE_CLIENT_ID,
    mountGoogleButton,
    handleGoogleCredential,
  }
}
