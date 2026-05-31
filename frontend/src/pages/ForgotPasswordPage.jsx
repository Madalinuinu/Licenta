import { useEffect, useState } from 'react'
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

  useEffect(() => {
    if (!success) {
      return
    }
    const timeoutId = window.setTimeout(() => setSuccess(''), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [success])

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
      setError('The code must be 6 digits.')
      return
    }

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await forgotPasswordConfirm({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      })
      setSuccess('Password reset. You can sign in now.')
      window.setTimeout(() => navigate('/signin'), 1500)
    } catch (resetError) {
      setError(resetError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="signin-card">
      <h1 className="signin-card__title">Reset password</h1>
      <p className="signin-card__intro">Enter your email to receive a reset code.</p>
      {error && <p className="message error">{error}</p>}
      {success && <p className="message success">{success}</p>}

      {step === 1 ? (
        <form onSubmit={handleSendCode} className="signin-card__form">
          <div className="signin-field">
            <label htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              type="email"
              placeholder="Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <button type="submit" className="signin-card__submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send code'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleReset} className="signin-card__form">
          <p className="signin-card__intro signin-card__intro--compact">
            Enter the 6-digit code sent to <strong>{email}</strong>
          </p>
          <div className="signin-field">
            <label htmlFor="forgot-code">Reset code</label>
            <input
              id="forgot-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
              required
            />
          </div>
          <PasswordField
            variant="signin"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="New password"
            autoComplete="new-password"
          />
          {newPassword && (
            <p className={`password-strength ${strength.className}`}>
              Password strength: {strength.label}
            </p>
          )}
          <PasswordField
            variant="signin"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Confirm new password"
            autoComplete="new-password"
          />
          <button type="submit" className="signin-card__submit" disabled={isSubmitting}>
            {isSubmitting ? 'Resetting...' : 'Reset password'}
          </button>
        </form>
      )}

      <div className="signin-card__back">
        <Link to="/signin" className="signin-card__back-link">
          <span className="signin-card__back-icon" aria-hidden="true">
            ←
          </span>
          Back to Sign in
        </Link>
      </div>
    </div>
  )
}
