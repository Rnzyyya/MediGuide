/**
 * QuickReplies Component
 * Shows suggestion chips for quick user responses
 * Props:
 * - suggestions: Array of suggestion objects {id, text, action}
 * - onSelect: Callback when suggestion is clicked
 * - disabled: Whether chips are clickable
 */
function QuickReplies({ suggestions = [], onSelect, disabled = false }) {
  if (!suggestions || suggestions.length === 0) {
    return null
  }

  return (
    <div className="quick-replies">
      {suggestions.map((suggestion) => (
        <button
          key={suggestion.id}
          className="quick-replies__chip"
          onClick={() => onSelect(suggestion)}
          disabled={disabled}
          aria-label={`Quick reply: ${suggestion.text}`}
        >
          {suggestion.text}
        </button>
      ))}
    </div>
  )
}

export default QuickReplies
