import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PasswordField from '../components/PasswordField.jsx'
import { forgotPasswordConfirm, forgotPasswordInit } from '../sportlinkApi.js'
import { getPasswordStrength } from '../utils/passwordStrength.js'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const strength = getPasswordStrength(newPassword)

  async function handleSendCode(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setIsSubmitting(true)
    try {
      const response = await forgotPasswordInit({ email: email.trim() })
      setSuccess(response.message)
      setStep(2)
    } catch (sendError) {
      setError(sendError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleReset(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (code.length !== 6) {
      setError('Codul trebuie sa aiba 6 cifre.')
      return
    }

    if (newPassword.length < 6) {
      setError('Parola noua trebuie sa aiba minim 6 caractere.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Parolele nu coincid.')
      return
    }

    setIsSubmitting(true)
    try {
      await forgotPasswordConfirm({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      })
      setSuccess('Parola a fost resetata. Te poti autentifica acum.')
      window.setTimeout(() => navigate('/'), 1500)
    } catch (resetError) {
      setError(resetError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-panel">
      <h2>Resetare parola</h2>
      {error && <p className="message error">{error}</p>}
      {success && <p className="message success">{success}</p>}

      {step === 1 ? (
        <form onSubmit={handleSendCode} className="form">
          <p className="hint">Introdu emailul contului. Daca exista, vei primi un cod de resetare.</p>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Se trimite...' : 'Trimite cod'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleReset} className="form">
          <p className="hint">Cod trimis la {email}</p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="Cod 6 cifre"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            required
          />
          <PasswordField
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="Parola noua"
            autoComplete="new-password"
          />
          {newPassword && (
            <p className={`password-strength ${strength.className}`}>
              Puterea parolei: {strength.label}
            </p>
          )}
          <PasswordField
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Confirma parola noua"
            autoComplete="new-password"
          />
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Se reseteaza...' : 'Reseteaza parola'}
          </button>
        </form>
      )}

      <p className="hint">
        <Link to="/">Inapoi la login</Link>
      </p>
    </div>
  )
}
