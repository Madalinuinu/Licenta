import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import PasswordField from '../components/PasswordField.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { loginUser } from '../sportlinkApi.js'
import { consumeSessionExpiredFlag } from '../utils/tokenUtils.js'
import { saveRegistrationDraft } from '../utils/userStorage.js'

export default function AuthPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [searchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login'
  const [tab, setTab] = useState(initialTab)
  const [form, setForm] = useState({ username: '', password: '', rememberMe: false })
  const [error, setError] = useState('')
  const [sessionNotice, setSessionNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (consumeSessionExpiredFlag()) {
      setSessionNotice('Sesiunea a expirat. Te rugam sa te autentifici din nou.')
    }
  }, [])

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
    } catch (loginError) {
      const message = loginError.message.toLowerCase()
      if (message.includes('email not verified')) {
        setError(
          `${loginError.message} Poti continua verificarea din pagina de inregistrare.`,
        )
        return
      }
      setError(loginError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-panel">
      <div className="auth-panel__brand">
        <h1>SportLink</h1>
        <p>Gaseste lobby-uri sportive si joaca cu oameni noi.</p>
      </div>

      <div className="auth-tabs">
        <button
          type="button"
          className={tab === 'login' ? 'auth-tab auth-tab--active' : 'auth-tab'}
          onClick={() => setTab('login')}
        >
          Login
        </button>
        <button
          type="button"
          className={tab === 'register' ? 'auth-tab auth-tab--active' : 'auth-tab'}
          onClick={() => setTab('register')}
        >
          Inregistrare
        </button>
      </div>

      {tab === 'login' ? (
        <form onSubmit={handleLogin} className="form">
          <h2>Autentificare</h2>
          {sessionNotice && <p className="message error">{sessionNotice}</p>}
          {error && <p className="message error">{error}</p>}
          <input
            type="text"
            placeholder="Username sau email"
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
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.rememberMe}
              onChange={(event) => updateField('rememberMe', event.target.checked)}
            />
            Tine-ma minte (7 zile)
          </label>
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Se autentifica...' : 'Login'}
          </button>
          <p className="hint">
            <Link to="/forgot-password">Ai uitat parola?</Link>
          </p>
          {error.toLowerCase().includes('email not verified') && (
            <p className="hint">
              <Link to="/register?step=verify">Continua verificarea emailului</Link>
            </p>
          )}
        </form>
      ) : (
        <div className="auth-register-intro">
          <h2>Creeaza cont</h2>
          <p className="hint">
            Inregistrarea dureaza 3 pasi: date cont, verificare email si sporturi preferate.
          </p>
          <button type="button" className="auth-register-btn" onClick={() => navigate('/register')}>
            Incepe inregistrarea
          </button>
        </div>
      )}
    </div>
  )
}
