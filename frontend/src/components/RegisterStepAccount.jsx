import { useEffect, useState } from 'react'
import { checkUsernameAvailable } from '../sportlinkApi.js'
import { getPasswordStrength } from '../utils/passwordStrength.js'
import { normalizeUsername, validateUsername } from '../utils/usernameValidation.js'
import PasswordField from './PasswordField.jsx'

export default function RegisterStepAccount({
  onSubmit,
  isSubmitting,
  error,
  initialEmail = '',
  initialUsername = '',
  emailReadOnly = false,
}) {
  const [form, setForm] = useState({
    email: initialEmail,
    username: initialUsername,
    password: '',
    confirmPassword: '',
  })
  const [validationError, setValidationError] = useState('')
  const [usernameStatus, setUsernameStatus] = useState({ checking: false, available: null, message: '' })

  const strength = getPasswordStrength(form.password)
  const normalizedInitialUsername = normalizeUsername(initialUsername)

  useEffect(() => {
    if (initialEmail || initialUsername) {
      setForm((current) => ({
        ...current,
        email: initialEmail || current.email,
        username: initialUsername || current.username,
      }))
    }
  }, [initialEmail, initialUsername])

  useEffect(() => {
    if (!form.username || validateUsername(form.username)) {
      setUsernameStatus({ checking: false, available: null, message: '' })
      return undefined
    }

    if (
      emailReadOnly &&
      normalizedInitialUsername &&
      normalizeUsername(form.username) === normalizedInitialUsername
    ) {
      setUsernameStatus({ checking: false, available: true, message: '' })
      return undefined
    }

    const timer = window.setTimeout(async () => {
      setUsernameStatus({ checking: true, available: null, message: '' })
      try {
        const response = await checkUsernameAvailable(normalizeUsername(form.username))
        setUsernameStatus({
          checking: false,
          available: response.available,
          message: response.message ?? '',
        })
      } catch {
        setUsernameStatus({ checking: false, available: null, message: '' })
      }
    }, 400)

    return () => window.clearTimeout(timer)
  }, [emailReadOnly, form.username, normalizedInitialUsername])

  function updateField(field, value) {
    if (field === 'username') {
      setForm((current) => ({ ...current, username: value.toLowerCase() }))
      return
    }
    setForm((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    setValidationError('')

    if (!isValidEmail(form.email)) {
      setValidationError('Enter a valid email address.')
      return
    }

    const usernameError = validateUsername(form.username)
    if (usernameError) {
      setValidationError(usernameError)
      return
    }

    const ownsPrefilledUsername =
      emailReadOnly &&
      normalizedInitialUsername &&
      normalizeUsername(form.username) === normalizedInitialUsername

    if (usernameStatus.available === false && !ownsPrefilledUsername) {
      setValidationError(usernameStatus.message || 'This username is not available.')
      return
    }

    if (form.password.length < 6) {
      setValidationError('Password must be at least 6 characters.')
      return
    }

    if (form.password !== form.confirmPassword) {
      setValidationError('Passwords do not match.')
      return
    }

    onSubmit({
      email: form.email.trim(),
      username: normalizeUsername(form.username),
      password: form.password,
      acceptedTerms: true,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="signin-card__form">
      <h2>Step 1: Account details</h2>
      <p className="hint">Enter your email, username, and password.</p>
      {(validationError || error) && <p className="message error">{validationError || error}</p>}
      <input
        type="email"
        placeholder="Email"
        value={form.email}
        onChange={(event) => updateField('email', event.target.value)}
        readOnly={emailReadOnly}
        required
        autoComplete="email"
      />
      <input
        type="text"
        placeholder="Username"
        value={form.username}
        onChange={(event) => updateField('username', event.target.value)}
        required
        autoComplete="username"
      />
      {form.username && (
        <p
          className={
            usernameStatus.checking
              ? 'hint'
              : usernameStatus.available
                ? 'message success'
                : usernameStatus.available === false
                  ? 'message error'
                  : 'hint'
          }
        >
          {usernameStatus.checking
            ? 'Checking username...'
            : usernameStatus.available === true
              ? 'Username available'
              : usernameStatus.available === false
                ? usernameStatus.message || 'Username unavailable'
                : ''}
        </p>
      )}
      <PasswordField
        variant="signin"
        value={form.password}
        onChange={(event) => updateField('password', event.target.value)}
        placeholder="Password"
        autoComplete="new-password"
      />
      {form.password && (
        <p className={`password-strength ${strength.className}`}>
          Password strength: {strength.label}
        </p>
      )}
      <PasswordField
        variant="signin"
        value={form.confirmPassword}
        onChange={(event) => updateField('confirmPassword', event.target.value)}
        placeholder="Confirm password"
        autoComplete="new-password"
      />
      <button type="submit" className="signin-card__submit" disabled={isSubmitting || usernameStatus.checking}>
        {isSubmitting ? 'Creating account...' : 'Next'}
      </button>
    </form>
  )
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
