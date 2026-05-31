export default function NotificationsPanel({ invites, onViewLobby, onAccept, onDecline }) {
  return (
    <div className="dashboard-panel">
      <header className="dashboard-panel__header">
        <h2>Notifications</h2>
        <p className="dashboard-panel__subtitle">Pending invites and updates.</p>
      </header>

      <section className="card dashboard-panel__card">
        <h3>Lobby invitations</h3>
        {invites.length === 0 ? (
          <p className="dashboard-panel__placeholder">No pending lobby invitations.</p>
        ) : (
          <div className="dashboard-social__requests">
            {invites.map((invite) => (
              <div key={invite.id} className="dashboard-social__friend-row dashboard-social__invite-row">
                <div className="dashboard-social__invite-text">
                  <strong>@{invite.senderUsername}</strong> invited you to{' '}
                  <em>
                    {invite.lobbySport} - {invite.lobbyLocation}
                  </em>
                </div>
                <div className="dashboard-social__friend-actions">
                  <button type="button" className="button-secondary button-small" onClick={() => onViewLobby?.(invite)}>
                    View lobby
                  </button>
                  <button type="button" className="button-secondary button-small" onClick={() => onAccept?.(invite)}>
                    Accept & Join
                  </button>
                  <button type="button" className="button-danger button-small" onClick={() => onDecline?.(invite)}>
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
