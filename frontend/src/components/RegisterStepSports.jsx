import { formatSportCodeEn } from '../utils/sportLabels.js'

function SportCheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2 6l2.5 2.5L10 3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function RegisterStepSports({
  sports,
  selectedSports,
  onToggleSport,
  onSubmit,
  isSubmitting,
  error,
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
      className="signin-card__form register-sports-form"
    >
      <h2>Step 3: Favorite sports</h2>
      <p className="hint">Choose at least one sport. Recommended lobbies will appear first.</p>
      {error && <p className="message error">{error}</p>}

      <div className="register-sport-grid" role="group" aria-label="Favorite sports">
        {sports.map((sport) => {
          const isSelected = selectedSports.includes(sport.code)
          const label = formatSportCodeEn(sport.code) || sport.displayName

          return (
            <button
              key={sport.code}
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              className={`register-sport-card ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onToggleSport(sport.code)}
            >
              <span className="register-sport-card__label">{label}</span>
              <span className="register-sport-card__check" aria-hidden="true">
                {isSelected && <SportCheckIcon />}
              </span>
            </button>
          )
        })}
      </div>

      <button type="submit" className="signin-card__submit" disabled={isSubmitting || selectedSports.length === 0}>
        {isSubmitting ? 'Saving...' : 'Complete registration'}
      </button>
    </form>
  )
}
