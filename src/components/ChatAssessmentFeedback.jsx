import { useState } from 'react'
import { CheckCircle2, Loader2, Send, ThumbsDown, ThumbsUp } from 'lucide-react'
import { CHAT_FEEDBACK_REASONS, submitChatFeedback } from '../services/chatFeedback'
import './ChatAssessmentFeedback.css'

const COPY = {
  english: {
    question: 'Was this symptom summary helpful?',
    helpful: 'Helpful',
    improve: 'Needs improvement',
    reason: 'What should be improved?',
    choose: 'Choose a reason',
    send: 'Send feedback',
    thanks: 'Feedback recorded. Thank you.',
    privacy: 'Saves structured labels only, not your chat messages.',
  },
  filipino: {
    question: 'Nakatulong ba ang buod ng sintomas?',
    helpful: 'Nakatulong',
    improve: 'May dapat ayusin',
    reason: 'Ano ang dapat ayusin?',
    choose: 'Pumili ng dahilan',
    send: 'Ipadala ang feedback',
    thanks: 'Naitala ang feedback. Salamat.',
    privacy: 'Mga label lamang ang itatala, hindi ang iyong mga mensahe.',
  },
}

function ChatAssessmentFeedback({ context }) {
  const [mode, setMode] = useState('idle')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const copy = COPY[context.language] || COPY.english

  async function submit(rating, selectedReason = null) {
    setMode('submitting')
    setError('')
    try {
      await submitChatFeedback(context, rating, selectedReason)
      setMode('submitted')
    } catch (submitError) {
      setMode(rating === 'needs_improvement' ? 'reason' : 'idle')
      setError(submitError.message)
    }
  }

  if (mode === 'submitted') {
    return (
      <div className="chat-feedback chat-feedback--complete" role="status">
        <CheckCircle2 size={16} aria-hidden="true" /> {copy.thanks}
      </div>
    )
  }

  const isSubmitting = mode === 'submitting'

  return (
    <section className="chat-feedback" aria-label="Chatbot assessment feedback">
      <div className="chat-feedback__question">
        <span>{copy.question}</span>
        <div className="chat-feedback__choices">
          <button type="button" disabled={isSubmitting} onClick={() => { setReason(''); submit('helpful') }}>
            <ThumbsUp size={15} aria-hidden="true" /> {copy.helpful}
          </button>
          <button type="button" disabled={isSubmitting} onClick={() => { setMode('reason'); setError('') }}>
            <ThumbsDown size={15} aria-hidden="true" /> {copy.improve}
          </button>
        </div>
      </div>
      <small className="chat-feedback__privacy">{copy.privacy}</small>

      {(mode === 'reason' || (isSubmitting && reason)) && (
        <div className="chat-feedback__reason">
          <label>
            <span>{copy.reason}</span>
            <select value={reason} disabled={isSubmitting} onChange={(event) => setReason(event.target.value)}>
              <option value="">{copy.choose}</option>
              {CHAT_FEEDBACK_REASONS.map((item) => (
                <option key={item.value} value={item.value}>{item[context.language] || item.english}</option>
              ))}
            </select>
          </label>
          <button type="button" disabled={!reason || isSubmitting} onClick={() => submit('needs_improvement', reason)}>
            {isSubmitting ? <Loader2 size={15} className="spinning" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
            {copy.send}
          </button>
        </div>
      )}

      {error && <p className="chat-feedback__error" role="alert">{error}</p>}
    </section>
  )
}

export default ChatAssessmentFeedback
