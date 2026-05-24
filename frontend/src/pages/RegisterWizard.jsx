import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import RegisterStepAccount from '../components/RegisterStepAccount.jsx'
import RegisterStepSports from '../components/RegisterStepSports.jsx'
import RegisterStepVerify from '../components/RegisterStepVerify.jsx'
import {
  completeOnboarding,
  getSports,
  registerInit,
  resendVerificationCode,
  verifyEmail,
} from '../sportlinkApi.js'
import { useAuth } from '../context/AuthContext.jsx'
import {
  clearRegistrationDraft,
  loadRegistrationDraft,
  saveRegistrationDraft,
} from '../utils/userStorage.js'

export default function RegisterWizard() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [searchParams] = useSearchParams()
  const initialStep = searchParams.get('step') === 'sports' ? 3 : searchParams.get('step') === 'verify' ? 2 : 1

  const [step, setStep] = useState(initialStep)
  const [draft, setDraft] = useState(loadRegistrationDraft)
  const [sports, setSports] = useState([])
  const [selectedSports, setSelectedSports] = useState([])
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)

  useEffect(() => {
    getSports()
      .then(setSports)
      .catch((loadError) => setError(loadError.message))
  }, [])

  async function handleRegisterInit(payload) {
    setIsSubmitting(true)
    setError('')
    try {
      const response = await registerInit(payload)
      const nextDraft = {
        userId: response.userId,
        email: response.email ?? payload.email,
        username: response.username,
      }
      setDraft(nextDraft)
      saveRegistrationDraft(nextDraft)
      setStep(2)
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleVerify(payload) {
    setIsSubmitting(true)
    setError('')
    try {
      const response = await verifyEmail(payload)
      const nextDraft = {
        userId: response.userId,
        email: response.email ?? payload.email,
        username: response.username,
        emailVerified: response.emailVerified,
      }
      setDraft(nextDraft)
      saveRegistrationDraft(nextDraft)
      setStep(3)
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResend(payload) {
    setIsResending(true)
    setError('')
    try {
      await resendVerificationCode(payload)
    } catch (resendError) {
      setError(resendError.message)
    } finally {
      setIsResending(false)
    }
  }

  function toggleSport(sportCode) {
    setSelectedSports((current) =>
      current.includes(sportCode)
        ? current.filter((code) => code !== sportCode)
        : [...current, sportCode],
    )
  }

  async function handleCompleteOnboarding() {
    if (!draft?.userId) {
      setError('Sesiunea de inregistrare a expirat. Incepe din nou.')
      return
    }

    setIsSubmitting(true)
    setError('')
    try {
      const response = await completeOnboarding({
        userId: draft.userId,
        sports: selectedSports,
      })
      login(response)
      clearRegistrationDraft()
      navigate('/home', { state: { successMessage: `Bine ai venit, ${response.username}!` } })
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  let content
  if (step === 1) {
    content = (
      <RegisterStepAccount onSubmit={handleRegisterInit} isSubmitting={isSubmitting} error={error} />
    )
  } else if (step === 2) {
    content = (
      <RegisterStepVerify
        email={draft?.email ?? ''}
        onSubmit={handleVerify}
        onResend={handleResend}
        isSubmitting={isSubmitting}
        isResending={isResending}
        error={error}
      />
    )
  } else {
    content = (
      <RegisterStepSports
        sports={sports}
        selectedSports={selectedSports}
        onToggleSport={toggleSport}
        onSubmit={handleCompleteOnboarding}
        isSubmitting={isSubmitting}
        error={error}
      />
    )
  }

  return <div className="auth-panel auth-panel--register">{content}</div>
}
