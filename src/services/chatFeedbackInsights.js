import config from '../config.js'
import { clearAdminSession, getAdminAccessToken } from './adminAuth.js'

const BREAKDOWN_FIELDS = ['reason', 'language', 'care_category', 'response_source']

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
}

export function prepareChatFeedbackSummary(data) {
  const totals = data?.totals || {}
  const total = count(totals.total)
  const helpful = count(totals.helpful)
  const needsImprovement = count(totals.needs_improvement)

  return {
    total,
    helpful,
    needsImprovement,
    helpfulRate: total ? Math.round((helpful / total) * 1000) / 10 : null,
    breakdowns: Object.fromEntries(BREAKDOWN_FIELDS.map((field) => [
      field,
      (Array.isArray(data?.breakdowns?.[field]) ? data.breakdowns[field] : [])
        .filter((row) => typeof row?.value === 'string' && count(row.count) > 0)
        .map((row) => ({ value: row.value, count: count(row.count) })),
    ])),
  }
}

export async function getChatFeedbackSummary({ signal, period = 'all' } = {}) {
  const token = await getAdminAccessToken()
  if (!token) {
    const error = new Error('Clinic sign-in is required.')
    error.status = 401
    throw error
  }

  const query = period === 'all' ? '' : `?${new URLSearchParams({ period })}`
  const response = await fetch(`${config.API_URL}/api/chat-feedback/summary${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    signal,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401) clearAdminSession()
    const error = new Error(data.error || 'Unable to load chatbot insights.')
    error.status = response.status
    throw error
  }

  return prepareChatFeedbackSummary(data)
}
