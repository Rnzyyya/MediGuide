import config from '../config'

/**
 * Send a message to the MediGuide Flask API
 * Returns { botReply, newState, showChips }
 */
export async function sendMessageToAPI(message, conversationState = null) {
  const response = await fetch(`${config.API_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      state: conversationState,
    }),
  })

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`)
  }

  const data = await response.json()

  return {
    botReply: data.reply,
    newState: data.state,
    showChips: data.chips || [],
  }
}
