const SPORT_LABELS = {
  FOOTBALL: 'Fotbal',
  BASKETBALL: 'Baschet',
  TENNIS: 'Tenis',
  VOLLEYBALL: 'Volei',
  PADEL: 'Padel',
  RUNNING: 'Alergare',
  SWIMMING: 'Inot',
  CYCLING: 'Ciclism',
}

export function formatSportCode(code) {
  return SPORT_LABELS[code] ?? code
}

export function lobbyMatchesPreferences(lobbySport, preferredSports = []) {
  if (!lobbySport || preferredSports.length === 0) {
    return false
  }

  const normalizedLobbySport = normalize(lobbySport)
  return preferredSports.some((sportCode) => {
    const label = formatSportCode(sportCode)
    return normalize(sportCode) === normalizedLobbySport || normalize(label) === normalizedLobbySport
  })
}

function normalize(value) {
  return value.trim().toLowerCase().replace(/\s+/g, '_')
}
