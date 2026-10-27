export function getWorkspaceFeedback({ error, mutationPending, isLoading, statusMessage }) {
  if (error) return { type: 'error', message: error }
  if (mutationPending || isLoading) {
    return {
      type: 'info',
      message: mutationPending ? 'Processing clinic request. Please wait.' : 'Loading clinic records.',
    }
  }
  if (statusMessage) return { type: 'success', message: statusMessage }
  return null
}
