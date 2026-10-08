import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import PrivacyNotice from './PrivacyNotice'
import { cycleDialogTab } from '../services/dialogKeyboard'

export default function PrivacyDialog({ open, onClose, language, onWithdraw }) {
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement
    const dialog = dialogRef.current
    dialog.showModal()
    closeRef.current?.focus()
    return () => {
      dialog.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [open])
  if (!open) return null
  return (
    <dialog ref={dialogRef} className="privacy-dialog" aria-labelledby="privacy-dialog-title" onKeyDown={cycleDialogTab} onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header>
        <h2 id="privacy-dialog-title">Privacy & Data</h2>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close privacy notice" title="Close privacy notice"><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="privacy-dialog__content" role="region" aria-label="Privacy notice details" tabIndex={0}><PrivacyNotice initialLanguage={language} inDialog /></div>
      {onWithdraw && <footer><button type="button" onClick={onWithdraw}>Stop chat and clear consent</button></footer>}
    </dialog>
  )
}
