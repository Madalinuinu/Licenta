import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GoogleMark from '../components/GoogleMark.jsx'
import PasswordField from '../components/PasswordField.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useGoogleAuth } from '../hooks/useGoogleAuth.js'
import { loginUser } from '../sportlinkApi.js'
import { consumeSessionExpiredFlag } from '../utils/tokenUtils.js'
import { saveRegistrationDraft } from '../utils/userStorage.js'

const LOGIN_LOCK_UNTIL_KEY = 'sportlink_login_lock_until'
const LOGIN_LOCK_MS = 5 * 60 * 1000

export default function SignInPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [form, setForm] = useState({ username: '', password: '', rememberMe: true })
  const [error, setError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [lockUntilMs, setLockUntilMs] = useState(() => getStoredLockUntil())
  const [nowMs, setNowMs] = useState(Date.now())
  const googleButtonRef = useRef(null)
  const { googleClientId, mountGoogleButton } = useGoogleAuth({ rememberMe: form.rememberMe })

  useEffect(() => {
    if (consumeSessionExpiredFlag()) {
      setSessionNotice('Sesiunea a expirat. Te rugam sa te autentifici din nou.')
    }
  }, [])

  useEffect(() => {
    if (!lockUntilMs) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)

    return () => window.clearInterval(intervalId)
  }, [lockUntilMs])

  useEffect(() => {
    if (!lockUntilMs) {
      return
    }
    if (Date.now() >= lockUntilMs) {
      clearLoginLock()
      setLockUntilMs(null)
      setNowMs(Date.now())
      setError('')
    }
  }, [lockUntilMs, nowMs])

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
    if (sessionNotice) {
      setSessionNotice('')
    }
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleLogin(event) {
    event.preventDefault()
    if (isLocked(lockUntilMs)) {
      return
    }
    if (sessionNotice) {
      setSessionNotice('')
    }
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
      const rawMessage = loginError.message || ''
      const message = rawMessage.toLowerCase()
      if (message.includes('too many attempts')) {
        const until = Date.now() + LOGIN_LOCK_MS
        storeLoginLock(until)
        setLockUntilMs(until)
        setNowMs(Date.now())
        setError('Prea multe incercari. Incearca din nou in 5 minute.')
        return
      }
      if (message.includes('email not verified')) {
        setError(`${loginError.message} Poti continua verificarea din pagina de inregistrare.`)
        return
      }
      setError(rawMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const lockCountdown = getLockCountdown(lockUntilMs, nowMs)
  const isLoginLocked = lockCountdown.totalSeconds > 0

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
      {isLoginLocked && (
        <p className="signin-card__message signin-card__message--error">
          Reincearca in {lockCountdown.label}.
        </p>
      )}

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

        <button type="submit" className="signin-card__submit" disabled={isSubmitting || isLoginLocked}>
          {isSubmitting ? 'Signing in...' : isLoginLocked ? `Try again in ${lockCountdown.label}` : 'Sign in'}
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

function getStoredLockUntil() {
  const raw = sessionStorage.getItem(LOGIN_LOCK_UNTIL_KEY)
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= Date.now()) {
    clearLoginLock()
    return null
  }
  return parsed
}

function storeLoginLock(untilMs) {
  sessionStorage.setItem(LOGIN_LOCK_UNTIL_KEY, String(untilMs))
}

function clearLoginLock() {
  sessionStorage.removeItem(LOGIN_LOCK_UNTIL_KEY)
}

function isLocked(lockUntilMs) {
  return Number.isFinite(lockUntilMs) && Date.now() < lockUntilMs
}

function getLockCountdown(lockUntilMs, nowMs) {
  if (!Number.isFinite(lockUntilMs)) {
    return { totalSeconds: 0, label: '00:00' }
  }
  const remainingSeconds = Math.max(0, Math.ceil((lockUntilMs - nowMs) / 1000))
  const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, '0')
  const seconds = String(remainingSeconds % 60).padStart(2, '0')
  return {
    totalSeconds: remainingSeconds,
    label: `${minutes}:${seconds}`,
  }
}
