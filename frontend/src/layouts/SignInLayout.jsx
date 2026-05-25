import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export default function SignInLayout({ children }) {
  useEffect(() => {
    document.body.classList.add('auth-route', 'signin-route')
    return () => {
      document.body.classList.remove('auth-route', 'signin-route')
    }
  }, [])

  return (
    <div className="signin-page">
      <header className="signin-page__header">
        <Link to="/" className="signin-page__logo">
          SportLink
        </Link>
      </header>
      <main className="signin-page__main">{children}</main>
    </div>
  )
}
