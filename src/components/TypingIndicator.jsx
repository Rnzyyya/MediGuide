import './TypingIndicator.css'

/**
 * TypingIndicator Component
 * Shows animated dots while bot is "typing"
 */
function TypingIndicator() {
  return (
    <div className="typing-indicator">
      <span className="typing-indicator__dot"></span>
      <span className="typing-indicator__dot"></span>
      <span className="typing-indicator__dot"></span>
    </div>
  )
}

export default TypingIndicator
