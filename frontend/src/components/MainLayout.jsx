import { Link } from 'react-router-dom'

export default function MainLayout({ children }) {
  return (
    <main className="app">
      <header className="app-header">
        <h1>SportLink</h1>
        <p>Gaseste lobby-uri sportive si joaca cu oameni noi.</p>
        <nav className="nav-links">
          <Link to="/home">Acasa</Link>
          <Link to="/profile">Profil</Link>
        </nav>
      </header>
      {children}
    </main>
  )
}
