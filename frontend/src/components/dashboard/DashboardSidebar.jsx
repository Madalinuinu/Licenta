const NAV_ITEMS = [
  { id: 'lobbies', label: 'Lobbies', icon: '⚽' },
  { id: 'discover-sports', label: 'Discover sports', icon: '🧭' },
  { id: 'communities', label: 'Communities', icon: '🤝' },
  { id: 'profile', label: 'Profile', icon: '👤' },
  { id: 'friends', label: 'Friends', icon: '👥' },
]

export default function DashboardSidebar({ activeSection, onSelect, onLogout }) {
  return (
    <aside className="dashboard-sidebar">
      <div className="dashboard-sidebar__brand">
        <span className="dashboard-sidebar__logo">SportLink</span>
      </div>

      <nav className="dashboard-sidebar__nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`dashboard-sidebar__link ${activeSection === item.id ? 'is-active' : ''}`}
            onClick={() => onSelect(item.id)}
          >
            <span className="dashboard-sidebar__icon" aria-hidden="true">
              {item.icon}
            </span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="dashboard-sidebar__footer">
        <button type="button" className="dashboard-sidebar__logout" onClick={onLogout}>
          Sign out
        </button>
      </div>
    </aside>
  )
}
