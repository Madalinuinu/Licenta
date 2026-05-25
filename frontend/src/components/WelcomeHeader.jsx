import { Link } from 'react-router-dom'
import WelcomeHeaderActions from './WelcomeHeaderActions.jsx'

export default function WelcomeHeader() {
  return (
    <header className="welcome-header">
      <Link to="/" className="welcome-header__logo">
        SportLink
      </Link>
      <WelcomeHeaderActions />
    </header>
  )
}
