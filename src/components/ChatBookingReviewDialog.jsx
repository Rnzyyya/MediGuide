import { useEffect, useRef } from 'react'
import { ArrowRight, ClipboardCheck, X } from 'lucide-react'
import { cycleDialogTab } from '../services/dialogKeyboard'
import { getChatBookingCopy } from '../services/chatBookingCopy'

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
  const copy = getChatBookingCopy(draft.language)

  return (
    <dialog
      ref={dialogRef}
      className="chat-booking-dialog"
      lang={draft.language === 'filipino' ? 'fil' : 'en'}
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
            <h2 id="chat-booking-review-title">{copy.title}</h2>
          </div>
          <button type="button" onClick={onCancel} aria-label={copy.close}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <p id="chat-booking-review-description" className="chat-booking-dialog__intro">
          {copy.intro}
        </p>

        <div className="chat-booking-dialog__fields">
          <label className="chat-booking-field chat-booking-field--wide">
            <span>{copy.concern} *</span>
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
            <span>{copy.affectedArea}</span>
            <input
              type="text"
              value={draft.affectedArea}
              onChange={(event) => onChange('affectedArea', event.target.value)}
              maxLength={120}
            />
          </label>

          <label className="chat-booking-field">
            <span>{copy.symptoms}</span>
            <input
              type="text"
              value={draft.symptoms}
              onChange={(event) => onChange('symptoms', event.target.value)}
              maxLength={400}
            />
          </label>

          <label className="chat-booking-field">
            <span>{copy.severity}</span>
            <select value={draft.severity} onChange={(event) => onChange('severity', event.target.value)}>
              <option value="">{copy.notRecorded}</option>
              {Object.entries(copy.severityOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>

          <label className="chat-booking-field">
            <span>{copy.duration}</span>
            <select value={draft.duration} onChange={(event) => onChange('duration', event.target.value)}>
              <option value="">{copy.notRecorded}</option>
              {Object.entries(copy.durationOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>

          <label className="chat-booking-field chat-booking-field--wide">
            <span>{copy.description}</span>
            <textarea
              value={draft.description}
              onChange={(event) => onChange('description', event.target.value)}
              maxLength={1000}
              rows={3}
            />
          </label>
        </div>

        <footer className="chat-booking-dialog__actions">
          <button className="chat-booking-dialog__cancel" type="button" onClick={onCancel}>{copy.cancel}</button>
          <button className="chat-booking-dialog__continue" type="submit">
            {copy.continue} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </footer>
      </form>
    </dialog>
  )
}

export default ChatBookingReviewDialog
