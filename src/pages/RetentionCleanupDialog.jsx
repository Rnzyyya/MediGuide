import { useEffect, useRef, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'

export default function RetentionCleanupDialog({ preview, onCancel, onConfirm, returnFocusRef, writeBlocked = false }) {
  const dialog = useRef(null)
  const submitting = useRef(false)
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const hasRecords = preview.appointments + preview.chatbot_feedback > 0

  useEffect(() => {
    const element = dialog.current
    const previousFocus = returnFocusRef?.current || document.activeElement
    element.showModal()
    return () => {
      element.close()
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (confirmation !== 'CLEANUP' || !hasRecords || submitting.current || error || writeBlocked) return
    submitting.current = true
    setBusy(true)
    try {
      await onConfirm(preview.preview_token)
    } catch (failure) {
      setError(`${failure.message || 'Cleanup could not be verified.'} Close and review a fresh preview before trying again. A lost response may mean cleanup already completed.`)
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="delete-record-dialog" aria-labelledby="retention-cleanup-title" aria-describedby="retention-cleanup-warning" onCancel={(event) => { event.preventDefault(); if (!submitting.current) onCancel() }}>
      <form onSubmit={submit}>
        <h2 id="retention-cleanup-title">Review retention cleanup</h2>
        <p id="retention-cleanup-warning">This permanently redacts booking details and removes the messages, appointment uploads and expired feedback below. It cannot be undone. Proceed only after the clinic approves its retention policy.</p>
        <dl className="retention-preview-counts">
          <div><dt>Closed appointments</dt><dd>{preview.appointments}</dd></div>
          <div><dt>Clinic messages</dt><dd>{preview.messages}</dd></div>
          <div><dt>Appointment uploads</dt><dd>{preview.documents}</dd></div>
          <div><dt>Expired feedback</dt><dd>{preview.chatbot_feedback}</dd></div>
          <div><dt>Linked patient profiles retained</dt><dd>{preview.linked_patient_profiles_retained}</dd></div>
        </dl>
        <p>Patient profiles, clinical records, audit history, provider backups and their links remain. This is not full anonymization or patient-record deletion.</p>
        <p>Storage deletion and database updates are separate operations. If an error occurs, some uploads may already have been removed.</p>
        {(preview.more_appointments || preview.more_feedback) && <p>More records are eligible beyond this bounded batch. Review a new preview before running another batch.</p>}
        {hasRecords ? <label className="appointment-field">
          <span>Type CLEANUP to confirm</span>
          <input autoFocus autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={busy || Boolean(error)} />
        </label> : <p>No expired records are eligible for cleanup.</p>}
        {error && <p role="alert">{error}</p>}
        {writeBlocked && <p role="alert">An earlier change needs verification. Close this dialog and review its result before another cleanup.</p>}
        <div className="delete-record-dialog__actions">
          <button autoFocus={!hasRecords} type="button" className="admin-action-btn" onClick={onCancel} disabled={busy}>Close</button>
          <button type="submit" className="admin-action-btn admin-action-btn--danger" disabled={!hasRecords || confirmation !== 'CLEANUP' || busy || Boolean(error) || writeBlocked} aria-busy={busy}>
            {busy ? <Loader2 size={16} className="spinning" aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
            {busy ? 'Cleaning...' : 'Confirm cleanup'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
