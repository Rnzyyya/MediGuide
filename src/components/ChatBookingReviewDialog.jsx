import { useEffect, useRef } from 'react'
import { ArrowRight, ClipboardCheck, X } from 'lucide-react'
import { cycleDialogTab } from '../services/dialogKeyboard'

function ChatBookingReviewDialog({ draft, onChange, onCancel, onContinue }) {
  const dialogRef = useRef(null)
  const initialFocusRef = useRef(null)
  const isOpen = Boolean(draft)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !isOpen) return
    const previousFocus = document.activeElement
    if (!dialog.open) dialog.showModal()
    initialFocusRef.current?.focus()

    return () => {
      if (dialog.open) dialog.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [isOpen])

  if (!draft) return null

  return (
    <dialog
      ref={dialogRef}
      className="chat-booking-dialog"
      aria-labelledby="chat-booking-review-title"
      aria-describedby="chat-booking-review-description"
      onKeyDown={cycleDialogTab}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
    >
      <form onSubmit={(event) => { event.preventDefault(); onContinue() }}>
        <header className="chat-booking-dialog__header">
          <div>
            <ClipboardCheck size={20} aria-hidden="true" />
            <h2 id="chat-booking-review-title">Review your symptom summary</h2>
          </div>
          <button type="button" onClick={onCancel} aria-label="Close review">
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <p id="chat-booking-review-description" className="chat-booking-dialog__intro">
          Correct anything the chatbot misunderstood. This is not a diagnosis, and nothing is sent to the clinic until you submit the appointment form.
        </p>

        <div className="chat-booking-dialog__fields">
          <label className="chat-booking-field chat-booking-field--wide">
            <span>Chief complaint or reason for visit *</span>
            <input
              ref={initialFocusRef}
              type="text"
              value={draft.concern}
              onChange={(event) => onChange('concern', event.target.value)}
              maxLength={200}
              required
            />
          </label>

          <label className="chat-booking-field">
            <span>Affected area</span>
            <input
              type="text"
              value={draft.affectedArea}
              onChange={(event) => onChange('affectedArea', event.target.value)}
              maxLength={120}
            />
          </label>

          <label className="chat-booking-field">
            <span>Reported symptoms</span>
            <input
              type="text"
              value={draft.symptoms}
              onChange={(event) => onChange('symptoms', event.target.value)}
              maxLength={400}
            />
          </label>

          <label className="chat-booking-field">
            <span>Severity</span>
            <select value={draft.severity} onChange={(event) => onChange('severity', event.target.value)}>
              <option value="">Not recorded</option>
              <option value="mild">Mild</option>
              <option value="moderate">Moderate</option>
              <option value="severe">Severe</option>
              <option value="uncertain">Not sure</option>
            </select>
          </label>

          <label className="chat-booking-field">
            <span>Duration</span>
            <select value={draft.duration} onChange={(event) => onChange('duration', event.target.value)}>
              <option value="">Not recorded</option>
              <option value="acute">Today or recent</option>
              <option value="days">A few days</option>
              <option value="chronic">A week or longer, or recurring</option>
              <option value="uncertain">Not sure</option>
            </select>
          </label>

          <label className="chat-booking-field chat-booking-field--wide">
            <span>Your description</span>
            <textarea
              value={draft.description}
              onChange={(event) => onChange('description', event.target.value)}
              maxLength={1000}
              rows={3}
            />
          </label>
        </div>

        <footer className="chat-booking-dialog__actions">
          <button className="chat-booking-dialog__cancel" type="button" onClick={onCancel}>Cancel</button>
          <button className="chat-booking-dialog__continue" type="submit">
            Continue to booking <ArrowRight size={17} aria-hidden="true" />
          </button>
        </footer>
      </form>
    </dialog>
  )
}

export default ChatBookingReviewDialog
