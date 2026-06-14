const SPORT_LABELS = {
  FOOTBALL: 'Football',
  BASKETBALL: 'Basketball',
  TENNIS: 'Tennis',
  VOLLEYBALL: 'Volleyball',
  RUNNING: 'Running',
  SWIMMING: 'Swimming',
  WORKOUT: 'Workout',
  GYM: 'Gym',
  CLIMBING: 'Climbing',
  PADEL: 'Padel',
  CYCLING: 'Cycling',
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
  PADEL: 'Padel',
  CYCLING: 'Cycling',
}

export function formatSportCode(code) {
  return SPORT_LABELS[code] ?? code
}

export function formatSportCodeEn(code) {
  return SPORT_LABELS_EN[code] ?? SPORT_LABELS[code] ?? code
}

const SELECTABLE_SPORT_CODES = [
  'FOOTBALL',
  'BASKETBALL',
  'TENNIS',
  'VOLLEYBALL',
  'RUNNING',
  'SWIMMING',
  'WORKOUT',
  'GYM',
  'CLIMBING',
]

const LABEL_TO_ENGLISH = {
  fotbal: 'Football',
  football: 'Football',
  baschet: 'Basketball',
  basketball: 'Basketball',
  volei: 'Volleyball',
  volleyball: 'Volleyball',
  tenis: 'Tennis',
  tennis: 'Tennis',
  handbal: 'Handball',
  handball: 'Handball',
  rugby: 'Rugby',
  badminton: 'Badminton',
  squash: 'Squash',
  alergare: 'Running',
  running: 'Running',
  inot: 'Swimming',
  înot: 'Swimming',
  swimming: 'Swimming',
  workout: 'Workout',
  gym: 'Gym',
  climbing: 'Climbing',
  catarare: 'Climbing',
  cățărare: 'Climbing',
  escalada: 'Climbing',
  escaladă: 'Climbing',
}

export function normalizeSportLabelToEnglish(label) {
  const value = (label ?? '').trim().toLowerCase()
  if (!value) {
    return ''
  }
  return LABEL_TO_ENGLISH[value] ?? label.trim()
}

export function buildSelectableEnglishSportLabels(availableSports = []) {
  const seen = new Set()
  const result = []

  const addLabel = (label) => {
    const english = normalizeSportLabelToEnglish(label)
    if (!english) {
      return
    }
    const key = english.toLowerCase()
    if (seen.has(key)) {
      return
    }
    seen.add(key)
    result.push(english)
  }

  for (const sport of availableSports) {
    if (sport?.code) {
      addLabel(formatSportCodeEn(sport.code))
    } else if (sport?.displayName) {
      addLabel(sport.displayName)
    }
  }

  for (const code of SELECTABLE_SPORT_CODES) {
    addLabel(formatSportCodeEn(code))
  }

  return result.sort((a, b) => a.localeCompare(b))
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
