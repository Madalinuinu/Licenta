import { useEffect, useState } from 'react'
import { getLobbyTimeLeftLabel, getLobbyTimeLeftTickInterval } from '../utils/lobbyTimeLeft.js'

export default function LobbyCountdown({ dateTime, className = '' }) {
  const [label, setLabel] = useState(() => getLobbyTimeLeftLabel(dateTime))

  useEffect(() => {
    function refresh() {
      setLabel(getLobbyTimeLeftLabel(dateTime))
    }

    refresh()
    const intervalMs = getLobbyTimeLeftTickInterval(dateTime)
    if (!intervalMs) {
      return undefined
    }

    const intervalId = window.setInterval(refresh, intervalMs)
    return () => window.clearInterval(intervalId)
  }, [dateTime])

  if (!label) {
    return null
  }

  return (
    <span className={`lobby-countdown ${className}`.trim()} title={`Starts ${new Date(dateTime).toLocaleString()}`}>
      {label}
    </span>
  )
}
