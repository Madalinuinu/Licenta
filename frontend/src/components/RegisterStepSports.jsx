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
      className="form"
    >
      <h2>Pas 3: Sporturi preferate</h2>
      <p className="hint">Alege minim un sport. Lobby-urile recomandate vor aparea primele.</p>
      {error && <p className="message error">{error}</p>}
      <div className="sport-grid">
        {sports.map((sport) => {
          const isSelected = selectedSports.includes(sport.code)
          return (
            <label key={sport.code} className={`sport-option ${isSelected ? 'selected' : ''}`}>
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSport(sport.code)}
              />
              <span>{sport.displayName}</span>
            </label>
          )
        })}
      </div>
      <button type="submit" disabled={isSubmitting || selectedSports.length === 0}>
        {isSubmitting ? 'Se salveaza...' : 'Finalizeaza contul'}
      </button>
    </form>
  )
}
