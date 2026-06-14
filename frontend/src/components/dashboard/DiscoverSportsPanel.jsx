import { useMemo, useState } from 'react'
import LocationMapPicker, { CURATED_BRASOV_VENUES } from './LocationMapPicker.jsx'

const DEFAULT_SPORTS = [
  { code: 'FOOTBALL', displayName: 'Football' },
  { code: 'BASKETBALL', displayName: 'Basketball' },
  { code: 'TENNIS', displayName: 'Tennis' },
  { code: 'VOLLEYBALL', displayName: 'Volleyball' },
  { code: 'RUNNING', displayName: 'Running' },
  { code: 'SWIMMING', displayName: 'Swimming' },
  { code: 'WORKOUT', displayName: 'Workout' },
  { code: 'GYM', displayName: 'Gym' },
  { code: 'CLIMBING', displayName: 'Climbing' },
]

const SPORT_DETAILS = {
  football: {
    overview: 'A team sport focused on coordination, passing rhythm, and fast transitions.',
    tips: [
      'Warm up ankles, knees, and groin before sprinting or kicking.',
      'Keep your head up while receiving the ball to scan teammates early.',
      'Hydrate every 15-20 minutes in warm weather matches.',
    ],
    rules: ['Avoid dangerous tackles and always call fouls clearly in casual games.'],
    fallbackLocations: ['Stadionul Municipal, Brașov', 'Parcul Sportiv Brașov'],
  },
  basketball: {
    overview: 'Explosive sport that builds speed, balance, and decision making.',
    tips: [
      'Use low stance and short steps on defense to protect your knees.',
      'Practice layups with both hands to finish under pressure.',
      'Communicate screens and switches loudly with your team.',
    ],
    rules: ['No pushing and no hand checking on drives in friendly games.'],
    fallbackLocations: ['Sala Sporturilor Brașov', 'Parcul Sportiv Brașov'],
  },
  tennis: {
    overview: 'Individual or doubles sport with focus on timing, footwork, and consistency.',
    tips: [
      'Split-step right before opponent contact to react faster.',
      'Keep rallies safe early, then attack short balls.',
      'Change grips only if needed; simplicity helps under fatigue.',
    ],
    rules: ['Respect line calls and replay disputed points in amateur sessions.'],
    fallbackLocations: ['Tenis Club Olimpia, Brașov', 'Terenuri Coresi, Brașov'],
  },
  volleyball: {
    overview: 'Team sport based on positioning, communication, and quick reflexes.',
    tips: [
      'Call every ball early to avoid teammate collisions.',
      'Use legs on serve receive, not only arms.',
      'Rotate correctly and keep coverage after each attack.',
    ],
    rules: ['Maximum 3 touches per side and no lifted carry on sets.'],
    fallbackLocations: ['Sala Sporturilor Brașov', 'Parcul Sportiv Brașov'],
  },
  running: {
    overview: 'Accessible endurance sport for cardio, mobility, and mental clarity.',
    tips: [
      'Start easy and increase pace only after 10 minutes.',
      'Use one rest day weekly to prevent overuse injuries.',
      'Pick routes with safe lighting and stable surfaces.',
    ],
    rules: ['Run on the right side on shared tracks and respect walkers.'],
    fallbackLocations: ['Parcul Nicolae Titulescu, Brașov', 'Lacul Noua, Brașov'],
  },
  swimming: {
    overview: 'Low-impact full-body training with high cardio benefits.',
    tips: [
      'Breathe every 2-3 strokes to maintain stable rhythm.',
      'Focus on long body line and controlled kick.',
      'Use goggles and cap to keep sessions consistent.',
    ],
    rules: ['Shower before entering the pool and respect lane speed.'],
    fallbackLocations: ['Paradisul Acvatic, Brașov', 'Bazin Sala Sporturilor, Brașov'],
  },
  workout: {
    overview: 'Bodyweight and functional movement sessions in open spaces.',
    tips: [
      'Keep strict form before adding volume or intensity.',
      'Alternate push, pull, and leg patterns for balance.',
      'Use progressive overload week by week.',
    ],
    rules: ['Control descents and avoid dropping from bars when crowded.'],
    fallbackLocations: ['Parcul Tractorul - Street Workout', 'Parc Calisthenics Aleea Mercur'],
  },
  gym: {
    overview: 'Strength and conditioning training with structured progression.',
    tips: [
      'Track sets, reps, and load to ensure progress.',
      'Prioritize compound lifts before isolation exercises.',
      'Rest 2-3 minutes on heavy sets for better quality reps.',
    ],
    rules: ['Use spotters on heavy lifts and rerack all equipment.'],
    fallbackLocations: ['Dr.FIT Brașov', '18GYM Coresi', 'World Class AFI Brașov', 'Evolution Fitness'],
  },
  climbing: {
    overview: 'Technical sport combining grip strength, planning, and mobility.',
    tips: [
      'Use feet first, arms second, to save energy.',
      'Preview route sequence before attempting the climb.',
      'Take short rests between hard attempts.',
    ],
    rules: ['Always check harness, knot, and belay before climbing.'],
    fallbackLocations: ['Natural High, Brașov', 'Pietrele lui Solomon'],
  },
}

export default function DiscoverSportsPanel({ availableSports = [] }) {
  const sports = useMemo(() => buildDiscoverSports(availableSports), [availableSports])
  const [expandedSportKey, setExpandedSportKey] = useState('')
  const [mapSport, setMapSport] = useState(null)
  const [selectedLocations, setSelectedLocations] = useState({})

  function toggleSport(key) {
    setExpandedSportKey((current) => (current === key ? '' : key))
  }

  function closeMap() {
    setMapSport(null)
  }

  return (
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Discover sports</h2>
        <p className="dashboard-panel__subtitle">
          Explore all sports, expand each one for tips, rules, and map locations.
        </p>
      </header>

      <div className="discover-sports-list">
        {sports.map((sport) => {
          const isExpanded = expandedSportKey === sport.key
          const details = SPORT_DETAILS[sport.key] ?? createGenericDetails(sport.displayName)
          const curatedLocations = CURATED_BRASOV_VENUES[sport.key] ?? []
          const visibleLocations = curatedLocations.length
            ? curatedLocations.map((item) => item.label)
            : details.fallbackLocations

          return (
            <article key={sport.key} className={`card discover-sport-card ${isExpanded ? 'is-expanded' : ''}`}>
              <button
                type="button"
                className="discover-sport-card__toggle"
                onClick={() => toggleSport(sport.key)}
                aria-expanded={isExpanded}
              >
                <span className="discover-sport-card__title">{sport.displayName}</span>
                <span className="discover-sport-card__chevron">{isExpanded ? '−' : '+'}</span>
              </button>

              {isExpanded && (
                <div className="discover-sport-card__content">
                  <p className="discover-sport-card__overview">{details.overview}</p>

                  <div className="discover-sport-card__columns">
                    <section>
                      <h4>Tips</h4>
                      <ul>
                        {details.tips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </section>
                    <section>
                      <h4>Rules</h4>
                      <ul>
                        {details.rules.map((rule) => (
                          <li key={rule}>{rule}</li>
                        ))}
                      </ul>
                    </section>
                  </div>

                  <section className="discover-sport-card__locations">
                    <h4>Locatii in Brașov</h4>
                    <ul>
                      {visibleLocations.map((location) => (
                        <li key={location}>{location}</li>
                      ))}
                    </ul>
                    <div className="discover-sport-card__actions">
                      <button type="button" onClick={() => setMapSport(sport)}>
                        Open map for {sport.displayName}
                      </button>
                      {selectedLocations[sport.key] && (
                        <p className="discover-sport-card__selected-location">
                          Selected from map: {selectedLocations[sport.key]}
                        </p>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </article>
          )
        })}
      </div>

      {mapSport && (
        <div className="discover-map-modal" role="dialog" aria-modal="true" aria-label={`Map for ${mapSport.displayName}`}>
          <div className="discover-map-modal__backdrop" onClick={closeMap} />
          <div className="discover-map-modal__panel">
            <div className="discover-map-modal__header">
              <h4>{mapSport.displayName} locations</h4>
              <button type="button" className="discover-map-modal__close" onClick={closeMap} aria-label="Close map">
                ×
              </button>
            </div>
            <LocationMapPicker
              sport={mapSport.displayName}
              locationQuery=""
              onMarkerSelect={(selectedMarker) => {
                setSelectedLocations((current) => ({
                  ...current,
                  [mapSport.key]: selectedMarker.label,
                }))
                closeMap()
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function buildDiscoverSports(availableSports) {
  const byKey = new Map()

  for (const sport of DEFAULT_SPORTS) {
    byKey.set(normalizeSportKey(sport.code), {
      code: sport.code,
      displayName: sport.displayName,
      key: normalizeSportKey(sport.code),
    })
  }

  for (const item of Array.isArray(availableSports) ? availableSports : []) {
    const key = normalizeSportKey(item?.code || item?.displayName || '')
    if (!key) {
      continue
    }
    const displayName = item?.displayName || prettifySportCode(item?.code || key)
    byKey.set(key, {
      code: item?.code || key.toUpperCase(),
      displayName,
      key,
    })
  }

  return Array.from(byKey.values())
}

function normalizeSportKey(value) {
  const raw = String(value || '').trim().toLowerCase()
  const aliases = {
    football: 'football',
    fotbal: 'football',
    basketball: 'basketball',
    baschet: 'basketball',
    tennis: 'tennis',
    tenis: 'tennis',
    volleyball: 'volleyball',
    volei: 'volleyball',
    running: 'running',
    alergare: 'running',
    swimming: 'swimming',
    inot: 'swimming',
    'înot': 'swimming',
    workout: 'workout',
    gym: 'gym',
    climbing: 'climbing',
    catarare: 'climbing',
    'cățărare': 'climbing',
    escalada: 'climbing',
    'escaladă': 'climbing',
    padel: 'padel',
    cycling: 'cycling',
    ciclism: 'cycling',
  }
  return aliases[raw] ?? raw.replace(/[_\s]+/g, '-')
}

function prettifySportCode(value) {
  return String(value || '')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function createGenericDetails(displayName) {
  return {
    overview: `${displayName} improves coordination, stamina, and consistency when practiced regularly.`,
    tips: [
      'Begin each session with a short mobility warm-up.',
      'Build intensity progressively from week to week.',
      'Use proper hydration and post-session recovery.',
    ],
    rules: ['Play fair, communicate clearly, and prioritize safety in group sessions.'],
    fallbackLocations: ['Parcul Sportiv Brașov', 'Zona centrală Brașov'],
  }
}

