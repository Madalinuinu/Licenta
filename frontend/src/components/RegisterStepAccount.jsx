import { useEffect, useState } from 'react'
import { checkUsernameAvailable } from '../sportlinkApi.js'
import { getPasswordStrength } from '../utils/passwordStrength.js'
import { normalizeUsername, validateUsername } from '../utils/usernameValidation.js'
import PasswordField from './PasswordField.jsx'

export default function RegisterStepAccount({ onSubmit, isSubmitting, error }) {
  const [form, setForm] = useState({
    email: '',
    username: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  })
  const [validationError, setValidationError] = useState('')
  const [usernameStatus, setUsernameStatus] = useState({ checking: false, available: null, message: '' })

  const strength = getPasswordStrength(form.password)

  useEffect(() => {
    if (!form.username || validateUsername(form.username)) {
      setUsernameStatus({ checking: false, available: null, message: '' })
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
  }, [form.username])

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

    if (!form.acceptedTerms) {
      setValidationError('Trebuie sa accepti termenii si conditiile.')
      return
    }

    if (!isValidEmail(form.email)) {
      setValidationError('Introdu o adresa de email valida.')
      return
    }

    const usernameError = validateUsername(form.username)
    if (usernameError) {
      setValidationError(usernameError)
      return
    }

    if (usernameStatus.available === false) {
      setValidationError(usernameStatus.message || 'Username-ul nu este disponibil.')
      return
    }

    if (form.password.length < 6) {
      setValidationError('Parola trebuie sa aiba minim 6 caractere.')
      return
    }

    if (form.password !== form.confirmPassword) {
      setValidationError('Parolele nu coincid.')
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
    <form onSubmit={handleSubmit} className="form">
      <h2>Pas 1: Date cont</h2>
      <p className="hint">Introdu emailul, username-ul si parola.</p>
      <p className="hint username-rules">
        Username valid: 3-30 caractere, incepe cu litera, doar a-z, 0-9, . _ -
      </p>
      {(validationError || error) && <p className="message error">{validationError || error}</p>}
      <input
        type="email"
        placeholder="Email"
        value={form.email}
        onChange={(event) => updateField('email', event.target.value)}
        required
        autoComplete="email"
      />
      <input
        type="text"
        placeholder="Username (ex: madalin_99)"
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
            ? 'Se verifica username-ul...'
            : usernameStatus.available === true
              ? 'Username disponibil'
              : usernameStatus.available === false
                ? usernameStatus.message || 'Username indisponibil'
                : ''}
        </p>
      )}
      <PasswordField
        value={form.password}
        onChange={(event) => updateField('password', event.target.value)}
        autoComplete="new-password"
      />
      {form.password && (
        <p className={`password-strength ${strength.className}`}>
          Puterea parolei: {strength.label}
        </p>
      )}
      <PasswordField
        value={form.confirmPassword}
        onChange={(event) => updateField('confirmPassword', event.target.value)}
        placeholder="Confirma parola"
        autoComplete="new-password"
      />
      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={form.acceptedTerms}
          onChange={(event) => updateField('acceptedTerms', event.target.checked)}
        />
        Accept termenii si conditiile SportLink
      </label>
      <button type="submit" disabled={isSubmitting || usernameStatus.checking}>
        {isSubmitting ? 'Se trimite...' : 'Next'}
      </button>
    </form>
  )
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
