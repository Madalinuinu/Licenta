import { useEffect } from 'react'
import WelcomeGeometricBackground from '../components/WelcomeGeometricBackground.jsx'

export default function WelcomeLayout({ children }) {
  useEffect(() => {
    document.body.classList.add('auth-route', 'welcome-route')
    return () => {
      document.body.classList.remove('auth-route', 'welcome-route')
    }
  }, [])

  return (
    <div className="welcome-page">
      <WelcomeGeometricBackground />
      {children}
    </div>
  )
}
