import { Link } from 'react-router-dom'
import WelcomeHeader from '../components/WelcomeHeader.jsx'

export default function AboutPage() {
  return (
    <div className="welcome-inner welcome-inner--about">
      <WelcomeHeader />

      <main className="welcome-about">
        <h1>About us</h1>
        <p>
          SportLink is a sports community platform that helps you discover events, connect with
          other athletes, and stay active together.
        </p>
        <p>
          Whether you play basketball, football, tennis, or any other sport, SportLink makes it
          easier to find your next game and grow your local sports network.
        </p>
        <Link to="/" className="welcome-about__back">
          ← Back to home
        </Link>
      </main>
    </div>
  )
}
