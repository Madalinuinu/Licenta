import { Link, useNavigate } from 'react-router-dom'

export default function WelcomeHeaderActions() {
  const navigate = useNavigate()

  return (
    <div className="welcome-header__actions">
      <Link to="/about" className="welcome-header__nav-link">
        About us
      </Link>
      <button
        type="button"
        className="welcome-btn welcome-btn--outline"
        onClick={() => navigate('/signin')}
      >
        Sign in
      </button>
      <button
        type="button"
        className="welcome-btn welcome-btn--primary"
        onClick={() => navigate('/register')}
      >
        Join now
      </button>
    </div>
  )
}
