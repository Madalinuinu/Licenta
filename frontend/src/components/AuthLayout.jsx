export default function AuthLayout({ children }) {
  return (
    <div className="auth-screen">
      <div className="auth-card">{children}</div>
    </div>
  )
}
