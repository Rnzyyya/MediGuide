import assert from 'node:assert/strict'
import test from 'node:test'
import { getAllowedAdminSections } from '../src/services/adminAccess.js'
import {
  getChatFeedbackSummary,
  prepareChatFeedbackSummary,
} from '../src/services/chatFeedbackInsights.js'

test('only super admins can navigate to chatbot insights', () => {
  for (const role of ['doctor', 'secretary', 'clinic_admin']) {
    assert.ok(!getAllowedAdminSections({ admin: { role } }).some((section) => section.id === 'insights'))
  }
  assert.ok(getAllowedAdminSections({ admin: { role: 'super_admin' } }).some((section) => section.id === 'insights'))
})

test('insights prepare aggregate counts and never return individual feedback', () => {
  const result = prepareChatFeedbackSummary({
    totals: { total: 3, helpful: 2, needs_improvement: 1 },
    breakdowns: {
      reason: [{ value: 'language_issue', count: 1 }],
      language: [{ value: 'filipino', count: 3 }],
      care_category: [{ value: 'joint', count: 3 }],
      response_source: [{ value: 'flask', count: 3 }],
    },
    feedback: [{ message: 'This must not be exposed', email: 'patient@example.com' }],
  })

  assert.equal(result.total, 3)
  assert.equal(result.helpfulRate, 66.7)
  assert.deepEqual(result.breakdowns.reason, [{ value: 'language_issue', count: 1 }])
  assert.ok(!('feedback' in result))
})

test('insights handle no feedback without dividing by zero', () => {
  const result = prepareChatFeedbackSummary({ totals: { total: 0, helpful: 0, needs_improvement: 0 } })
  assert.equal(result.helpfulRate, null)
  assert.deepEqual(result.breakdowns.language, [])
})

test('insights request uses staff bearer token and no-store cache', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  let request
  try {
    globalThis.window = {
      sessionStorage: {
        getItem: () => JSON.stringify({
          access_token: 'test-staff-token',
          expires_at: Date.now() + 3_600_000,
        }),
      },
    }
    globalThis.fetch = async (url, options) => {
      request = { url, options }
      return {
        ok: true,
        json: async () => ({ totals: { total: 1, helpful: 1, needs_improvement: 0 }, breakdowns: {} }),
      }
    }

    const summary = await getChatFeedbackSummary()
    assert.ok(request.url.endsWith('/api/chat-feedback/summary'))
    assert.equal(request.options.headers.Authorization, 'Bearer test-staff-token')
    assert.equal(request.options.cache, 'no-store')
    assert.equal(summary.helpfulRate, 100)
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})

test('insights request encodes the selected period', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  let requestUrl
  try {
    globalThis.window = {
      sessionStorage: {
        getItem: () => JSON.stringify({
          access_token: 'test-staff-token',
          expires_at: Date.now() + 3_600_000,
        }),
      },
    }
    globalThis.fetch = async (url) => {
      requestUrl = url
      return {
        ok: true,
        json: async () => ({ totals: { total: 0, helpful: 0, needs_improvement: 0 } }),
      }
    }

    await getChatFeedbackSummary({ period: '30d' })
    assert.equal(new URL(requestUrl).searchParams.get('period'), '30d')
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})

test('insights request clears an expired clinic session on 401', async () => {
  const oldWindow = globalThis.window
  const oldFetch = globalThis.fetch
  let sessionRemoved = false
  try {
    globalThis.window = {
      sessionStorage: {
        getItem: () => JSON.stringify({
          access_token: 'expired-staff-token',
          expires_at: Date.now() + 3_600_000,
        }),
        removeItem: () => { sessionRemoved = true },
      },
      dispatchEvent: () => {},
    }
    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Session expired' }),
    })

    await assert.rejects(getChatFeedbackSummary(), (error) => error.status === 401)
    assert.equal(sessionRemoved, true)
  } finally {
    globalThis.window = oldWindow
    globalThis.fetch = oldFetch
  }
})
