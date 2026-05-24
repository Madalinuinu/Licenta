import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PasswordField from '../components/PasswordField.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { loginUser, loginWithGoogle } from '../sportlinkApi.js'
import { consumeSessionExpiredFlag } from '../utils/tokenUtils.js'
import { saveRegistrationDraft } from '../utils/userStorage.js'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

export default function AuthPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [form, setForm] = useState({ username: '', password: '', rememberMe: false })
  const [error, setError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const googleButtonRef = useRef(null)
  const rememberMeRef = useRef(false)

  useEffect(() => {
    rememberMeRef.current = form.rememberMe
  }, [form.rememberMe])

  useEffect(() => {
    if (consumeSessionExpiredFlag()) {
      setSessionNotice('Sesiunea a expirat. Te rugam sa te autentifici din nou.')
    }
  }, [])

  const completeAuth = useCallback(async (response) => {
    if (!response.onboardingComplete) {
      saveRegistrationDraft({
        userId: response.userId,
        email: response.email,
        username: response.username,
        emailVerified: response.emailVerified,
      })
      navigate('/register?step=sports')
      return
    }

    login(response)
    navigate('/home')
  }, [login, navigate])

  const handleGoogleCredential = useCallback(async (googleResponse) => {
    setError('')
    setIsSubmitting(true)

    try {
      const response = await loginWithGoogle({
        idToken: googleResponse.credential,
        rememberMe: rememberMeRef.current,
      })
      await completeAuth(response)
    } catch (googleError) {
      setError(googleError.message)
    } finally {
      setIsSubmitting(false)
    }
  }, [completeAuth])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleButtonRef.current) {
      return undefined
    }

    let intervalId

    function mountGoogleButton() {
      if (!window.google?.accounts?.id || !googleButtonRef.current) {
        return false
      }

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredential,
      })

      googleButtonRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        width: Math.min(googleButtonRef.current.offsetWidth || 360, 400),
      })
      return true
    }

    if (!mountGoogleButton()) {
      intervalId = window.setInterval(() => {
        if (mountGoogleButton()) {
          window.clearInterval(intervalId)
        }
      }, 200)
    }

    return () => {
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [handleGoogleCredential])

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleLogin(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const response = await loginUser({
        username: form.username,
        password: form.password,
        rememberMe: form.rememberMe,
      })

      await completeAuth(response)
    } catch (loginError) {
      const message = loginError.message.toLowerCase()
      if (message.includes('email not verified')) {
        setError(`${loginError.message} Poti continua verificarea din pagina de inregistrare.`)
        return
      }
      setError(loginError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-panel auth-panel--spotify">
      <div className="auth-panel__top">
        <p className="auth-panel__welcome">Welcome back</p>
        <button type="button" className="auth-signup-link" onClick={() => navigate('/register')}>
          Sign up
        </button>
      </div>

      <h2>Log in to SportLink</h2>
      <p className="hint">Use your account and continue to your lobbies.</p>

      {sessionNotice && <p className="message error">{sessionNotice}</p>}
      {error && <p className="message error">{error}</p>}

      <form onSubmit={handleLogin} className="form">
        <input
          type="text"
          placeholder="Username or email"
          value={form.username}
          onChange={(event) => updateField('username', event.target.value)}
          required
          autoComplete="username"
        />
        <PasswordField
          value={form.password}
          onChange={(event) => updateField('password', event.target.value)}
          autoComplete="current-password"
        />

        <div className="auth-row">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.rememberMe}
              onChange={(event) => updateField('rememberMe', event.target.checked)}
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="auth-link">
            Forgot password?
          </Link>
        </div>

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in...' : 'Log in'}
        </button>

        <p className="auth-divider">or continue with</p>

        {GOOGLE_CLIENT_ID ? (
          <div ref={googleButtonRef} className="auth-google-host" />
        ) : (
          <button type="button" className="auth-social-btn" disabled>
            Continue with Google (neconfigurat)
          </button>
        )}

        {error.toLowerCase().includes('email not verified') && (
          <p className="hint">
            <Link to="/register?step=verify">Continue email verification</Link>
          </p>
        )}
      </form>
    </div>
  )
}
