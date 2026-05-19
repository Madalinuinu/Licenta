import { useEffect, useState } from 'react'

export default function RegisterStepVerify({
  email,
  onSubmit,
  onResend,
  isSubmitting,
  isResending,
  error,
}) {
  const [code, setCode] = useState('')
  const [cooldown, setCooldown] = useState(60)

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined
    }

    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({ email, code: code.trim() })
  }

  async function handleResend() {
    await onResend({ email })
    setCooldown(60)
  }

  return (
    <form onSubmit={handleSubmit} className="form">
      <h2>Pas 2: Verificare email</h2>
      <p className="hint">Am trimis un cod de 6 cifre la {email}.</p>
      {error && <p className="message error">{error}</p>}
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        placeholder="Cod 6 cifre"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
        required
      />
      <button type="submit" disabled={isSubmitting || code.length !== 6}>
        {isSubmitting ? 'Se verifica...' : 'Verifica contul'}
      </button>
      <button
        type="button"
        className="button-secondary"
        onClick={handleResend}
        disabled={isResending || cooldown > 0}
      >
        {cooldown > 0 ? `Retrimite cod (${cooldown}s)` : 'Retrimite cod'}
      </button>
    </form>
  )
}
