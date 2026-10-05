const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const KEY = /^v1\.[1-9]\d{9}\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const REPLY_NOT_CONFIRMED = 'The earlier reply is still unconfirmed. Do not resend it. Check the conversation with the clinic administrator.'

export function validReplyContext(context) {
  return Boolean(context && UUID.test(context.actorId) && UUID.test(context.appointmentId) && KEY.test(context.key))
}

export function replyConfirmationMatches(context, payload, data) {
  const message = data?.message
  return validReplyContext(context) && data?.retry_protected === true && typeof data.replayed === 'boolean'
    && UUID.test(message?.id) && message.appointment_id === context.appointmentId
    && message.sender === 'clinic' && message.message === payload.message.trim()
}

export function replyReceiptMatches(context, data) {
  const receipt = data?.reply_receipt
  return validReplyContext(context) && !data?.error && receipt?.status === 'saved'
    && receipt.appointment_id === context.appointmentId && UUID.test(receipt.message_id)
}

export function createClinicReplyRecovery({ request, recovery, getActorId, getIdentityScope = getActorId, makeKey = () => `v1.${Math.floor(Date.now() / 1000)}.${globalThis.crypto.randomUUID()}` }) {
  let checking = false
  let sending = false
  return {
    async send(payload) {
      if (sending || recovery.getSnapshot().status !== 'ready') throw new Error(REPLY_NOT_CONFIRMED)
      sending = true
      const actorId = getActorId()
      const identityScope = getIdentityScope()
      try {
        // Capability failure uses the existing unkeyed flow, never an automatic POST retry.
        const capability = await request('/api/health', { cache: 'no-store', timeoutMs: 10000 }).catch(() => null)
        if (!actorId || getActorId() !== actorId || getIdentityScope() !== identityScope) throw new Error('Sign in again before sending a reply.')
        const context = capability?.clinic_reply_retry_enabled === true
          ? Object.freeze({ actorId, appointmentId: payload.appointment_id, key: makeKey() }) : null
        if (context && !validReplyContext(context)) throw new Error('Reply recovery could not be prepared. No reply was sent.')
        return await request('/api/clinic-messages', {
          admin: true, method: 'POST', body: JSON.stringify(payload),
          ...(context ? { headers: { 'Idempotency-Key': context.key }, replyContext: context } : {}),
        })
      } finally {
        sending = false
      }
    },
    async check() {
      const actorId = getActorId()
      const identityScope = getIdentityScope()
      const context = recovery.getReplyContext(actorId)
      if (checking || !context) throw new Error(REPLY_NOT_CONFIRMED)
      checking = true
      try {
        const data = await request('/api/clinic-messages/receipt', {
          admin: true, cache: 'no-store', headers: { 'Idempotency-Key': context.key },
        })
        if (getActorId() !== actorId || getIdentityScope() !== identityScope || !replyReceiptMatches(context, data)
          || !recovery.resolveReply(context)) throw new Error(REPLY_NOT_CONFIRMED)
        return true
      } catch {
        throw new Error(REPLY_NOT_CONFIRMED)
      } finally {
        checking = false
      }
    },
  }
}
