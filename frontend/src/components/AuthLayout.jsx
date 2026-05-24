import { useEffect } from 'react'

export default function AuthLayout({ children }) {
  useEffect(() => {
    document.body.classList.add('auth-route')
    return () => document.body.classList.remove('auth-route')
  }, [])

  return (
    <div className="auth-screen">
      <div className="auth-shell">
        <section className="auth-left">
          <p className="auth-left__eyebrow">SportLink</p>
          <h1>Find players. Join matches. Stay active.</h1>
          <p className="auth-left__lead">
            Organize football, tennis, volleyball and more with people near you.
          </p>
          <div className="auth-left__decor" aria-hidden="true" />
        </section>
        <section className="auth-right">
          <div className="auth-right__content">{children}</div>
        </section>
      </div>
    </div>
  )
}
