import { useEffect } from 'react'
const WELCOME_ILLUSTRATION = '/designs/main-page-design.png'

export default function AuthLayout({ children }) {
  useEffect(() => {
    document.body.classList.add('auth-route')
    return () => document.body.classList.remove('auth-route')
  }, [])

  return (
    <div className="auth-screen">
      <div className="auth-shell">
        <section className="auth-left">
          <div className="auth-left__body">
            <h1>
              Find players. Join matches. <span>Stay active.</span>
            </h1>
            <p className="auth-left__lead">
              Organize football, tennis, volleyball and more with people near you.
            </p>
          </div>
          <img
            src={WELCOME_ILLUSTRATION}
            alt="SportLink community illustration"
            className="auth-left__illustration"
          />
        </section>

        <section className="auth-right">
          <div className="auth-right__content">
            <p className="auth-brand">SportLink</p>
            {children}
          </div>
        </section>
      </div>
    </div>
  )
}
