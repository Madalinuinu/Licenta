export default function CommunityJoinRequestPopup({ request, onDismiss, onAccept, onDecline }) {
  if (!request) {
    return null
  }

  return (
    <div className="lobby-invite-popup-overlay" onClick={() => onDismiss?.(request.id)}>
      <div
        className="lobby-invite-popup card"
        role="dialog"
        aria-modal="true"
        aria-label="Community join request"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="lobby-invite-popup__header">
          <h3>Join request</h3>
          <button type="button" className="button-secondary button-small" onClick={() => onDismiss?.(request.id)}>
            X
          </button>
        </div>
        <p className="lobby-invite-popup__text">
          <strong>@{request.requesterUsername}</strong> requested to join:
        </p>
        <p className="lobby-invite-popup__lobby">{request.communityName}</p>

        <div className="lobby-invite-popup__actions">
          <button type="button" className="button-secondary button-small" onClick={() => onAccept?.(request)}>
            Accept
          </button>
          <button type="button" className="button-danger button-small" onClick={() => onDecline?.(request)}>
            Decline
          </button>
        </div>
      </div>
    </div>
  )
}
