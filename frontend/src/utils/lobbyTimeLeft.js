export function getLobbyTimeLeftLabel(dateTime, now = new Date()) {
  const start = new Date(dateTime)
  if (Number.isNaN(start.getTime())) {
    return ''
  }

  const diffMs = start.getTime() - now.getTime()
  if (diffMs <= 0) {
    return 'Starting now'
  }

  const totalMinutes = Math.floor(diffMs / 60_000)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)

  if (days >= 2) {
    return `${days} days left`
  }
  if (days === 1) {
    return '1 day left'
  }
  if (hours >= 1) {
    return `${hours}h left`
  }
  return 'less than 1h left'
}

export function getLobbyTimeLeftTickInterval(dateTime, now = new Date()) {
  const start = new Date(dateTime)
  if (Number.isNaN(start.getTime())) {
    return null
  }

  const diffMs = start.getTime() - now.getTime()
  if (diffMs <= 0) {
    return null
  }

  return 60_000
}
