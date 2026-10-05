import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { CHAT_CONSENT_KEY, PRIVACY_NOTICE_VERSION, consentStorage, hasChatConsent, rememberChatConsent, forgetChatConsent } from '../src/services/chatPrivacy.js'
import { PRIVACY_CONTENT } from '../src/services/privacyContent.js'

function storage() {
  const data = new Map()
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) }
}

test('updated notice requires fresh consent and stores no transcript', () => {
  const store = storage()
  store.setItem('orthoguide_chat_privacy_consent_v1', 'accepted')
  assert.equal(hasChatConsent(store), false)
  rememberChatConsent(store)
  assert.equal(hasChatConsent(store), true)
  assert.equal(store.getItem(CHAT_CONSENT_KEY), 'accepted')
  forgetChatConsent(store)
  assert.equal(hasChatConsent(store), false)
  assert.equal(store.data.size, 0)
})

test('unavailable consent storage is fail-closed on load and cannot break in-memory consent', () => {
  const store = { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') }, removeItem() { throw Error('blocked') } }
  assert.equal(hasChatConsent(store), false)
  assert.doesNotThrow(() => rememberChatConsent(store))
  assert.doesNotThrow(() => forgetChatConsent(store))
  const browser = { get localStorage() { throw Error('blocked getter') } }
  assert.equal(consentStorage(browser), null)
  assert.equal(hasChatConsent(consentStorage(browser)), false)
  assert.doesNotThrow(() => rememberChatConsent(consentStorage(browser)))
})

test('English and Filipino notices cover the same data flows without anonymity or automatic deletion claims', () => {
  for (const content of Object.values(PRIVACY_CONTENT)) {
    assert.deepEqual(content.sections.map((section) => section.id), ['chat', 'booking', 'access', 'providers', 'device', 'feedback', 'retention', 'security', 'location', 'choices'])
    assert.ok(content.sections.every((section) => section.title && section.text.length > 80))
    const text = content.sections.map((section) => section.text).join(' ')
    for (const provider of ['Vercel', 'Render', 'Supabase', 'OpenRouteService']) assert.ok(text.includes(provider))
  }
  assert.match(PRIVACY_CONTENT.english.sections.find((section) => section.id === 'retention').text, /not automatic deletion/)
  assert.match(PRIVACY_CONTENT.english.sections.find((section) => section.id === 'feedback').text, /not a promise of anonymity/)
})

test('new appointment consent version matches the displayed notice', () => {
  const backend = readFileSync('backend/app.py', 'utf8')
  assert.ok(backend.includes(`PRIVACY_NOTICE_VERSION = "${PRIVACY_NOTICE_VERSION}"`))
})

test('privacy remains accessible after consent without navigating away from an active chat or booking', () => {
  for (const page of ['Chat', 'Appointments']) {
    const source = readFileSync(`src/pages/${page}.jsx`, 'utf8')
    assert.match(source, /aria-label="Privacy & Data"/)
    assert.match(source, /<PrivacyDialog open=\{privacyOpen\}/)
  }
  const source = readFileSync('src/pages/Chat.jsx', 'utf8')
  const withdraw = source.slice(source.indexOf('const handleWithdrawChatConsent'), source.indexOf('const showChips'))
  assert.match(withdraw, /requestVersion.current \+= 1/)
  assert.match(withdraw, /setMessageList\(\[\]\)/)
  assert.match(withdraw, /setAnnouncement\(null\)/)
  assert.match(withdraw, /setHasChatConsent\(false\)/)
})

test('privacy dialog uses native modality, Escape handling and focus restoration', () => {
  const source = readFileSync('src/components/PrivacyDialog.jsx', 'utf8')
  assert.match(source, /dialog.showModal\(\)/)
  assert.match(source, /onCancel=/)
  assert.match(source, /previousFocus.focus\(\)/)
  assert.match(source, /aria-label="Privacy notice details" tabIndex=\{0\}/)
  assert.match(readFileSync('src/components/PrivacyNotice.css', 'utf8'), /\.privacy-dialog \{ margin: auto;/)
})
