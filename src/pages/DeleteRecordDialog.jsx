import { useEffect, useRef, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'

export default function DeleteRecordDialog({ target, onCancel, onConfirm, writeBlocked = false }) {
  const dialog = useRef(null)
  const submitting = useRef(false)
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    const previousFocus = document.activeElement
    element.showModal()
    return () => {
      element.close()
      previousFocus?.focus()
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (confirmation !== 'DELETE' || submitting.current || writeBlocked) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      await onConfirm(target)
    } catch (failure) {
      setError(failure.message || 'Deletion failed. Please try again.')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="delete-record-dialog" aria-labelledby="delete-record-title" aria-describedby="delete-record-warning" onCancel={(event) => { event.preventDefault(); if (!submitting.current) onCancel() }}>
      <form onSubmit={submit}>
        <h2 id="delete-record-title">Delete {target.label}?</h2>
        <p id="delete-record-warning">This permanently deletes the archived record and cannot be undone.</p>
        {target.type === 'doctor' && <p>Associated schedules will also be deleted. Appointments and patient records will remain, but their doctor assignment will be cleared.</p>}
        <label className="appointment-field">
          <span>Type DELETE to confirm</span>
          <input autoFocus autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={busy} />
        </label>
        {error && <p role="alert">{error}</p>}
        {writeBlocked && <p role="alert">An earlier change needs verification. Close this dialog and review the affected record before another deletion.</p>}
        <div className="delete-record-dialog__actions">
          <button type="button" className="admin-action-btn" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="admin-action-btn admin-action-btn--danger" disabled={confirmation !== 'DELETE' || busy || writeBlocked}>
            {busy ? <Loader2 size={16} className="spinning" aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
            {busy ? 'Deleting...' : 'Permanently delete'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
