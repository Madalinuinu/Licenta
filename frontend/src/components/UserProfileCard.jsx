import { formatSportCode } from '../utils/sportLabels.js'

export default function UserProfileCard({ user, profile, onLogout }) {
  if (!user) {
    return <p>Niciun user autentificat.</p>
  }

  const sports = profile?.preferredSports?.length
    ? profile.preferredSports
    : (user.preferredSports ?? []).map(formatSportCode)

  return (
    <div>
      <p>
        <strong>{user.name}</strong> ({user.username})
      </p>
      <p>Email: {user.email ?? profile?.email ?? '-'}</p>
      <p>ID: {user.userId}</p>
      <p className="profile-bio">{profile?.bio ?? buildBio(sports)}</p>
      {sports.length > 0 && (
        <p>
          <strong>Preferinte:</strong> {sports.join(', ')}
        </p>
      )}
      <button type="button" onClick={onLogout}>
        Logout local
      </button>
    </div>
  )
}

function buildBio(sports) {
  if (!sports.length) {
    return 'Nicio preferinta sportiva setata inca.'
  }
  return `Sporturi preferate: ${sports.join(', ')}`
}
