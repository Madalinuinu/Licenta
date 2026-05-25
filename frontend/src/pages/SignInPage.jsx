import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GoogleMark from '../components/GoogleMark.jsx'
import PasswordField from '../components/PasswordField.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useGoogleAuth } from '../hooks/useGoogleAuth.js'
import { loginUser } from '../sportlinkApi.js'
import { consumeSessionExpiredFlag } from '../utils/tokenUtils.js'
import { saveRegistrationDraft } from '../utils/userStorage.js'

export default function SignInPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [form, setForm] = useState({ username: '', password: '', rememberMe: true })
  const [error, setError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const googleButtonRef = useRef(null)
  const { googleClientId, mountGoogleButton } = useGoogleAuth({ rememberMe: form.rememberMe })

  useEffect(() => {
    if (consumeSessionExpiredFlag()) {
      setSessionNotice('Sesiunea a expirat. Te rugam sa te autentifici din nou.')
    }
  }, [])

  const completeAuth = useCallback(
    async (response) => {
      if (!response.onboardingComplete) {
        saveRegistrationDraft({
          userId: response.userId,
          email: response.email,
          username: response.username,
          emailVerified: response.emailVerified,
        })
        navigate(response.emailVerified ? '/register?step=sports' : '/register?step=verify')
        return
      }

      login(response)
      navigate('/home')
    },
    [login, navigate],
  )

  const triggerGoogleSignIn = useCallback(() => {
    googleButtonRef.current?.querySelector('[role="button"]')?.click()
  }, [])

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) {
      return undefined
    }

    let intervalId

    if (!mountGoogleButton(googleButtonRef.current, 360)) {
      intervalId = window.setInterval(() => {
        if (mountGoogleButton(googleButtonRef.current, 360)) {
          window.clearInterval(intervalId)
        }
      }, 200)
    }

    return () => {
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [googleClientId, mountGoogleButton, form.rememberMe])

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
    <div className="signin-card">
      <h1 className="signin-card__title">Sign in</h1>
      <p className="signin-card__intro">
        New to SportLink?{' '}
        <button type="button" className="signin-card__link" onClick={() => navigate('/register')}>
          Join now
        </button>
      </p>

      {sessionNotice && <p className="signin-card__message signin-card__message--error">{sessionNotice}</p>}
      {error && <p className="signin-card__message signin-card__message--error">{error}</p>}

      <div className="signin-card__social">
        {googleClientId ? (
          <>
            <div ref={googleButtonRef} className="signin-google-mount" aria-hidden="true" />
            <button type="button" className="signin-card__google-btn" onClick={triggerGoogleSignIn}>
              <GoogleMark />
              Continue with Google
            </button>
          </>
        ) : (
          <button type="button" className="signin-card__google-btn" disabled>
            <GoogleMark />
            Continue with Google
          </button>
        )}
      </div>

      <div className="signin-card__divider">
        <span>or</span>
      </div>

      <form onSubmit={handleLogin} className="signin-card__form">
        <div className="signin-field">
          <label htmlFor="signin-username">Email or username</label>
          <input
            id="signin-username"
            type="text"
            value={form.username}
            onChange={(event) => updateField('username', event.target.value)}
            required
            autoComplete="username"
          />
        </div>

        <div className="signin-field">
          <label htmlFor="signin-password">Password</label>
          <PasswordField
            id="signin-password"
            variant="signin"
            value={form.password}
            onChange={(event) => updateField('password', event.target.value)}
            autoComplete="current-password"
          />
        </div>

        <Link to="/forgot-password" className="signin-card__forgot">
          Forgot password?
        </Link>

        <label className="signin-card__remember">
          <input
            type="checkbox"
            checked={form.rememberMe}
            onChange={(event) => updateField('rememberMe', event.target.checked)}
          />
          Keep me signed in
        </label>

        <button type="submit" className="signin-card__submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>

        {error.toLowerCase().includes('email not verified') && (
          <p className="signin-card__hint">
            <Link to="/register?step=verify">Continue email verification</Link>
          </p>
        )}
      </form>
    </div>
  )
}
