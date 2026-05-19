import { useEffect, useState } from 'react'

const SPLASH_DURATION_MS = 2200

export default function SplashScreen({ onFinish }) {
  const [isExiting, setIsExiting] = useState(false)

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setIsExiting(true), SPLASH_DURATION_MS - 450)
    const finishTimer = window.setTimeout(onFinish, SPLASH_DURATION_MS)
    return () => {
      window.clearTimeout(exitTimer)
      window.clearTimeout(finishTimer)
    }
  }, [onFinish])

  return (
    <div
      className={`splash-screen ${isExiting ? 'splash-screen--exit' : ''}`}
      aria-hidden="true"
    >
      <div className="splash-content">
        <div className="splash-logo">SportLink</div>
        <p className="splash-tagline">Gaseste. Joaca. Conecteaza-te.</p>
      </div>
    </div>
  )
}
