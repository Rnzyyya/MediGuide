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
function Message({ type, content, timestamp, isHTML = false, isEmergency = false, language }) {
  return (
    <div className={`message message--${type} ${isEmergency ? 'message--emergency' : ''}`} role="article" aria-label={type === 'bot' ? 'OrthoGuide reply' : 'Your message'} lang={type === 'bot' ? (language === 'filipino' ? 'fil' : 'en') : undefined}>
      {type === 'bot' && (
        <div className="message__avatar" aria-hidden="true">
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
        <time className="message__time" dateTime={timestamp.toISOString()}>
          {timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })}
        </time>
      </div>
    </div>
  )
}

export default Message
