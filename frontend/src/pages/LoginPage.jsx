import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { loginUser } from '../sportlinkApi.js'
import { persistUser, saveRegistrationDraft } from '../utils/userStorage.js'

export default function LoginPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const response = await loginUser(form)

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

      persistUser(response)
      navigate('/')
    } catch (loginError) {
      const message = loginError.message.toLowerCase()
      if (message.includes('email not verified')) {
        setError(
          `${loginError.message} You can continue verification on the registration page.`,
        )
        return
      }
      setError(loginError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form card">
      <h2>Login</h2>
      {error && <p className="message error">{error}</p>}
      <input
        type="text"
            placeholder="Username or email"
        value={form.username}
        onChange={(event) => updateField('username', event.target.value)}
        required
      />
      <input
        type="password"
        placeholder="Password"
        value={form.password}
        onChange={(event) => updateField('password', event.target.value)}
        required
      />
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in...' : 'Login'}
      </button>
      <p className="hint">
        Don&apos;t have an account? <Link to="/register">Sign up</Link>
      </p>
      {error.toLowerCase().includes('email not verified') && (
        <p className="hint">
          <Link to="/register?step=verify">Continue email verification</Link>
        </p>
      )}
    </form>
  )
}
