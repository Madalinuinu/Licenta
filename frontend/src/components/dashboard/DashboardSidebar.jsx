const NAV_ITEMS = [
  { id: 'lobbies', label: 'Lobbies' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'discover-sports', label: 'Discover sports' },
  { id: 'communities', label: 'Communities' },
  { id: 'profile', label: 'Profile' },
  { id: 'friends', label: 'Friends' },
  { id: 'statistics', label: 'Statistics' },
]

export default function DashboardSidebar({ activeSection, onSelect, onLogout, notificationCount = 0 }) {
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
            <span className="dashboard-sidebar__link-label">{item.label}</span>
            {item.id === 'notifications' && notificationCount > 0 && (
              <span className="dashboard-sidebar__badge" aria-label={`${notificationCount} pending notifications`}>
                {notificationCount}
              </span>
            )}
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
