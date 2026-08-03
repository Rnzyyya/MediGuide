import './Message.css'

/**
 * Message Component
 * Renders individual chat messages with different styles for user and bot
 * Props:
 * - type: 'user' or 'bot'
 * - content: Message text (supports HTML for bot messages)
 * - timestamp: Message timestamp
 * - isHTML: Whether to render content as HTML (default: false)
 * - isEmergency: Whether this is an emergency message (default: false)
 */
function Message({ type, content, timestamp, isHTML = false, isEmergency = false }) {
  return (
    <div className={`message message--${type} ${isEmergency ? 'message--emergency' : ''}`}>
      {type === 'bot' && (
        <div className="message__avatar">
          <div className="avatar">
            <span className="avatar__icon">OG</span>
          </div>
        </div>
      )}

      <div className="message__bubble">
        {isHTML ? (
          <div
            className="message__text message__text--html"
            dangerouslySetInnerHTML={{ __html: content }}
          />
        ) : (
          <p className="message__text">{content}</p>
        )}
        <span className="message__time">
          {timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })}
        </span>
      </div>
    </div>
  )
}

export default Message
