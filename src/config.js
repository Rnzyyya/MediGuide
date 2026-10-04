const env = import.meta.env || {}
const config = {
  API_URL: env.VITE_API_URL || 'http://localhost:5000',
  BOOKING_IDEMPOTENCY_ENABLED: env.VITE_BOOKING_IDEMPOTENCY_ENABLED === 'true',
  SUPABASE_URL: env.VITE_SUPABASE_URL || '',
  SUPABASE_PUBLISHABLE_KEY:
    env.VITE_SUPABASE_PUBLISHABLE_KEY
    || env.VITE_SUPABASE_ANON_KEY
    || '',
}

export default config
