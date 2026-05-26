import { Navigate } from 'react-router-dom'

export default function ProfilePage() {
  return <Navigate to="/home?section=profile" replace />
}
