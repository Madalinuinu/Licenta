const SPORT_LABELS = {
  FOOTBALL: 'Fotbal',
  BASKETBALL: 'Baschet',
  TENNIS: 'Tenis',
  VOLLEYBALL: 'Volei',
  RUNNING: 'Alergare',
  SWIMMING: 'Inot',
  WORKOUT: 'Workout',
  GYM: 'Gym',
  CLIMBING: 'Climbing',
  // Legacy labels kept for old stored users/lobbies.
  PADEL: 'Padel',
  CYCLING: 'Ciclism',
}

const SPORT_LABELS_EN = {
  FOOTBALL: 'Football',
  BASKETBALL: 'Basketball',
  TENNIS: 'Tennis',
  VOLLEYBALL: 'Volleyball',
  RUNNING: 'Running',
  SWIMMING: 'Swimming',
  WORKOUT: 'Workout',
  GYM: 'Gym',
  CLIMBING: 'Climbing',
  // Legacy labels kept for old stored users/lobbies.
  PADEL: 'Padel',
  CYCLING: 'Cycling',
}

export function formatSportCode(code) {
  return SPORT_LABELS[code] ?? code
}

export function formatSportCodeEn(code) {
  return SPORT_LABELS_EN[code] ?? SPORT_LABELS[code] ?? code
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
