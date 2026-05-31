export default function LobbyInvitePopup({ invite, onDismiss, onViewLobby, onAccept, onDecline }) {
  if (!invite) {
    return null
  }

  return (
    <div className="lobby-invite-popup-overlay" onClick={() => onDismiss?.(invite.id)}>
      <div
        className="lobby-invite-popup card"
        role="dialog"
        aria-modal="true"
        aria-label="Lobby invite"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="lobby-invite-popup__header">
          <h3>Lobby invite</h3>
          <button type="button" className="button-secondary button-small" onClick={() => onDismiss?.(invite.id)}>
            X
          </button>
        </div>
        <p className="lobby-invite-popup__text">
          <strong>@{invite.senderUsername}</strong> invited you to:
        </p>
        <p className="lobby-invite-popup__lobby">
          {invite.lobbySport} - {invite.lobbyLocation}
        </p>

        <div className="lobby-invite-popup__actions">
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
    </div>
  )
}
