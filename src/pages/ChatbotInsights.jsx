import { useEffect, useState } from 'react'
import { AlertCircle, BarChart3, Loader2, RefreshCw } from 'lucide-react'
import { CHAT_FEEDBACK_REASONS } from '../services/chatFeedback.js'
import { getChatFeedbackSummary } from '../services/chatFeedbackInsights.js'
import './ChatbotInsights.css'

const LABELS = {
  reason: Object.fromEntries(CHAT_FEEDBACK_REASONS.map(({ value, english }) => [value, english])),
  language: { english: 'English', filipino: 'Filipino' },
  care_category: {
    joint: 'Joints', muscle: 'Muscles', injury: 'Injuries',
    bone: 'Bones', spine: 'Spine', nerve: 'Nerves',
  },
  response_source: { fallback: 'Fallback response', flask: 'Server response' },
}

const GROUPS = [
  { field: 'reason', title: 'What needs improvement', denominator: 'needsImprovement' },
  { field: 'language', title: 'Language', denominator: 'total' },
  { field: 'care_category', title: 'Care category', denominator: 'total' },
  { field: 'response_source', title: 'Response source', denominator: 'total' },
]

const PERIODS = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'all', label: 'All available' },
]

function labelFor(field, value) {
  if (value === 'not_recorded') return 'Not recorded'
  return LABELS[field][value] || value.replaceAll('_', ' ')
}

function Breakdown({ group, summary }) {
  const rows = summary.breakdowns[group.field]
  const denominator = summary[group.denominator]

  return (
    <div className="chat-insights__group">
      <h3>{group.title}</h3>
      {rows.length === 0 ? (
        <p className="chat-insights__empty-group">No responses yet.</p>
      ) : (
        <ul>
          {rows.map((row) => (
            <li key={row.value}>
              <div className="chat-insights__row-heading">
                <span>{labelFor(group.field, row.value)}</span>
                <strong>{row.count.toLocaleString()}</strong>
              </div>
              <div className="chat-insights__bar" aria-hidden="true">
                <span style={{ width: `${denominator ? Math.min(100, (row.count / denominator) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function ChatbotInsights({ onSessionExpired }) {
  const [period, setPeriod] = useState('30d')
  const [refreshKey, setRefreshKey] = useState(0)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    setLoading(true)
    setError('')
    setSummary(null)

    getChatFeedbackSummary({ signal: controller.signal, period })
      .then((result) => { if (active) setSummary(result) })
      .catch((requestError) => {
        if (!active) return
        if (requestError.status === 401) {
          onSessionExpired(null)
          return
        }
        setError(controller.signal.aborted
          ? 'Loading timed out. Please try again.'
          : requestError.message)
      })
      .finally(() => {
        clearTimeout(timeout)
        if (active) setLoading(false)
      })

    return () => {
      active = false
      clearTimeout(timeout)
      controller.abort()
    }
  }, [period, refreshKey, onSessionExpired])

  return (
    <section className="appointment-section chat-insights">
      <div className="chat-insights__header">
        <div className="appointment-section__title">
          <BarChart3 size={18} aria-hidden="true" />
          <h2>Chatbot Insights</h2>
        </div>
        <button
          className="admin-action-btn"
          type="button"
          onClick={() => setRefreshKey((key) => key + 1)}
          disabled={loading}
          title="Refresh chatbot insights"
          aria-label="Refresh chatbot insights"
        >
          <RefreshCw size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="chat-insights__periods" role="group" aria-label="Feedback period">
        {PERIODS.map((option) => (
          <button
            key={option.value}
            type="button"
            className="chat-insights__period"
            aria-pressed={period === option.value}
            onClick={() => setPeriod(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading && <p className="chat-insights__state" role="status"><Loader2 size={17} className="spinning" aria-hidden="true" /> Loading feedback...</p>}
      {error && <p className="chat-insights__state chat-insights__state--error" role="alert"><AlertCircle size={17} aria-hidden="true" /> {error}</p>}
      {!loading && !error && summary?.total === 0 && (
        <p className="chat-insights__state">No assessment feedback has been submitted yet.</p>
      )}

      {!loading && !error && summary?.total > 0 && (
        <>
          <div className="chat-insights__metrics">
            <div><span>Responses</span><strong>{summary.total.toLocaleString()}</strong></div>
            <div><span>Helpful</span><strong>{summary.helpful.toLocaleString()}</strong></div>
            <div><span>Needs improvement</span><strong>{summary.needsImprovement.toLocaleString()}</strong></div>
            <div><span>Helpful rate</span><strong>{summary.helpfulRate}%</strong></div>
          </div>
          <p className="chat-insights__note">Helpful rate is the share of submitted feedback marked helpful. It is not a measure of clinical accuracy.</p>
          {summary.total < 20 && (
            <p className="chat-insights__note">Fewer than 20 responses in this period. Percentages may change substantially as more feedback arrives.</p>
          )}
          <div className="chat-insights__groups">
            {GROUPS.map((group) => <Breakdown key={group.field} group={group} summary={summary} />)}
          </div>
        </>
      )}
    </section>
  )
}
