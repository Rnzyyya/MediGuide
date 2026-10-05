import { useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, SearchCheck } from 'lucide-react'

export default function StaffWriteRecoveryNotice({ storageUnavailable, onConfirmed, pending, onCheckReply, checkingReply, replyCheckNotice }) {
  const [confirmation, setConfirmation] = useState('')
  const [checked, setChecked] = useState(false)
  const headingRef = useRef(null)
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
    headingRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [])
  return (
    <section className="staff-write-recovery" aria-labelledby="staff-write-recovery-title">
      <div role="alert">
        <h2 id="staff-write-recovery-title" tabIndex={-1} ref={headingRef}><AlertCircle size={16} aria-hidden="true" /> Change needs verification</h2>
        <p>{storageUnavailable
          ? 'Browser session storage is unavailable. Save-confirmation state cannot be preserved or cleared. Enable it before continuing; a previously submitted change may already be saved.'
          : 'An earlier change has no reliable confirmation. It may already be saved. Do not resend it yet.'}</p>
        <p>Review the affected record and, for a reply, the conversation. If its result is unclear or it may still be processing, ask the clinic administrator to verify it.</p>
      </div>
      {onCheckReply && <button className="admin-action-btn" type="button" disabled={pending} onClick={onCheckReply}>
        {checkingReply ? <Loader2 size={16} aria-hidden="true" /> : <SearchCheck size={16} aria-hidden="true" />}
        {checkingReply ? 'Checking reply...' : 'Check reply'}
      </button>}
      {replyCheckNotice && <p role="status">{replyCheckNotice}</p>}
      <label className="staff-write-recovery__check">
        <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} disabled={pending} />
        <span>I verified the earlier result with the clinic. Clear all unsent workspace drafts without resending them.</span>
      </label>
      <form onSubmit={(event) => { event.preventDefault(); if (checked && confirmation === 'CHECKED' && !pending) onConfirmed(confirmation) }}>
        <label className="appointment-field">
          <span>Type CHECKED after verification</span>
          <input autoComplete="off" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={pending} />
        </label>
        <button className="admin-action-btn" type="submit" disabled={!checked || confirmation !== 'CHECKED' || pending}>
          <CheckCircle2 size={16} aria-hidden="true" /> Clear drafts and resume
        </button>
      </form>
    </section>
  )
}
