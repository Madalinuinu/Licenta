import { useState } from 'react'
import { normalizeUsername, validateUsername } from '../utils/usernameValidation.js'

export default function RegisterStepAccount({ onSubmit, isSubmitting, error }) {
  const [form, setForm] = useState({
    email: '',
    username: '',
    password: '',
    confirmPassword: '',
  })
  const [validationError, setValidationError] = useState('')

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
      setValidationError('Introdu o adresa de email valida.')
      return
    }

    const usernameError = validateUsername(form.username)
    if (usernameError) {
      setValidationError(usernameError)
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
      />
      <input
        type="text"
        placeholder="Username (ex: madalin_99)"
        value={form.username}
        onChange={(event) => updateField('username', event.target.value)}
        required
        autoComplete="username"
      />
      <input
        type="password"
        placeholder="Parola"
        value={form.password}
        onChange={(event) => updateField('password', event.target.value)}
        required
      />
      <input
        type="password"
        placeholder="Confirma parola"
        value={form.confirmPassword}
        onChange={(event) => updateField('confirmPassword', event.target.value)}
        required
      />
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Se trimite...' : 'Next'}
      </button>
    </form>
  )
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
