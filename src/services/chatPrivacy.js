export const PRIVACY_NOTICE_VERSION = '2026-10-05'
export const CHAT_CONSENT_KEY = `orthoguide_chat_privacy_consent_${PRIVACY_NOTICE_VERSION}`

export function consentStorage(browser) {
  try { return browser.localStorage } catch { return null }
}

export function hasChatConsent(storage) {
  try { return storage.getItem(CHAT_CONSENT_KEY) === 'accepted' } catch { return false }
}

export function rememberChatConsent(storage) {
  try { storage.setItem(CHAT_CONSENT_KEY, 'accepted') } catch { /* Consent remains in memory if storage is unavailable. */ }
}

export function forgetChatConsent(storage) {
  try {
    storage.removeItem(CHAT_CONSENT_KEY)
    storage.removeItem('orthoguide_chat_privacy_consent_v1')
  } catch { /* Chat is still stopped in the current page. */ }
}
