import { useCallback, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import GoogleMark from '../components/GoogleMark.jsx'
import WelcomeHeader from '../components/WelcomeHeader.jsx'
import { useGoogleAuth } from '../hooks/useGoogleAuth.js'

const WELCOME_ILLUSTRATION = '/designs/main-page-design.png'

export default function WelcomePage() {
  const navigate = useNavigate()
  const googleButtonRef = useRef(null)
  const { googleClientId, mountGoogleButton } = useGoogleAuth()

  const triggerGoogleSignIn = useCallback(() => {
    const host = googleButtonRef.current
    if (!host) {
      return
    }
    host.querySelector('[role="button"]')?.click()
  }, [])

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) {
      return undefined
    }

    let intervalId

    if (!mountGoogleButton(googleButtonRef.current, 320)) {
      intervalId = window.setInterval(() => {
        if (mountGoogleButton(googleButtonRef.current, 320)) {
          window.clearInterval(intervalId)
        }
      }, 200)
    }

    return () => {
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [googleClientId, mountGoogleButton])

  return (
    <div className="welcome-inner welcome-inner--landing">
      <WelcomeHeader />

      <div className="welcome-shell">
        <section className="welcome-main">
          <h1>Welcome to your sports community</h1>

          <div className="welcome-actions">
            {googleClientId ? (
              <>
                <div ref={googleButtonRef} className="welcome-google-mount" aria-hidden="true" />
                <button type="button" className="welcome-btn welcome-btn--google" onClick={triggerGoogleSignIn}>
                  <GoogleMark className="welcome-btn__google-mark" />
                  Continue with Google
                </button>
              </>
            ) : (
              <button type="button" className="welcome-btn welcome-btn--google" disabled>
                <GoogleMark />
                Continue with Google
              </button>
            )}

            <button
              type="button"
              className="welcome-btn welcome-btn--email"
              onClick={() => navigate('/signin')}
            >
              Sign in with email
            </button>
          </div>

          <p className="welcome-footer">
            New to SportLink?{' '}
            <button type="button" className="welcome-link" onClick={() => navigate('/register')}>
              Join now
            </button>
          </p>
        </section>

        <section className="welcome-visual" aria-hidden="true">
          <div className="welcome-visual__circle">
            <img
              src={WELCOME_ILLUSTRATION}
              alt="SportLink community at the basketball court"
              className="welcome-visual__image"
            />
          </div>
        </section>
      </div>
    </div>
  )
}
