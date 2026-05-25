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
  const [draft, setDraft] = useState(loadRegistrationDraft)
  const initialStep = resolveRegisterStep(searchParams.get('step'), draft)
  const [step, setStep] = useState(initialStep)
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

  useEffect(() => {
    const latestDraft = loadRegistrationDraft()
    if (!latestDraft) {
      return
    }
    setDraft(latestDraft)
    const stepParam = searchParams.get('step')
    if (stepParam) {
      setStep(resolveRegisterStep(stepParam, latestDraft))
    }
  }, [searchParams])

  async function handleRegisterInit(payload) {
    setIsSubmitting(true)
    setError('')
    try {
      const response = await registerInit(payload)
      const nextDraft = {
        ...draft,
        userId: response.userId,
        email: response.email ?? payload.email,
        username: response.username,
        emailVerified: response.emailVerified ?? draft?.emailVerified,
      }
      setDraft(nextDraft)
      saveRegistrationDraft(nextDraft)
      setStep(nextDraft.emailVerified ? 3 : 2)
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
      <RegisterStepAccount
        initialEmail={draft?.email ?? ''}
        initialUsername={draft?.username ?? ''}
        emailReadOnly={Boolean(draft?.fromGoogle && draft?.email)}
        onSubmit={handleRegisterInit}
        isSubmitting={isSubmitting}
        error={error}
      />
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

  return (
    <div className="signin-card signin-card--register">
      <h1 className="signin-card__title">Join SportLink</h1>
      <p className="signin-card__intro">
        Already have an account?{' '}
        <button type="button" className="signin-card__link" onClick={() => navigate('/signin')}>
          Sign in
        </button>
      </p>
      {content}
    </div>
  )
}

function resolveRegisterStep(stepParam, draft) {
  if (stepParam === 'sports') {
    return 3
  }
  if (stepParam === 'verify') {
    return 2
  }
  if (stepParam === 'account' || draft?.fromGoogle) {
    return 1
  }
  return 1
}
