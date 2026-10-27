import config from '../config'
import { ORTHOPEDIC_CLINIC_HOURS } from './clinicSchedule'

export const PARTNER_CLINIC = {
  id: 'aic-health-hub-san-pablo',
  name: import.meta.env.VITE_PARTNER_CLINIC_NAME || 'AIC Health Hub San Pablo City',
  doctor: import.meta.env.VITE_PARTNER_DOCTOR_NAME || ORTHOPEDIC_CLINIC_HOURS.doctor,
  address:
    import.meta.env.VITE_PARTNER_CLINIC_ADDRESS
    || 'M. Alimario St. cor. Lt. R. Brion St., Brgy. III-F, San Pablo City, Laguna',
  phone: import.meta.env.VITE_PARTNER_CLINIC_PHONE || '09171055885',
  phoneDisplay: import.meta.env.VITE_PARTNER_CLINIC_PHONE || '0917 105 5885',
  email: 'aichealthhub@gmail.com',
  website: 'https://aichealthhub.com/pages/aic-health-hub-san-pablo-city',
  lat: Number(import.meta.env.VITE_PARTNER_CLINIC_LAT || 14.0685491),
  lon: Number(import.meta.env.VITE_PARTNER_CLINIC_LON || 121.3279795),
  schedule: ORTHOPEDIC_CLINIC_HOURS.days.map(({ label }) => ({
    day: label, hours: ORTHOPEDIC_CLINIC_HOURS.hours, status: 'By appointment',
  })),
  clinicHours: [
    { day: 'Monday - Friday', hours: '8:00 AM - 6:00 PM' },
    { day: 'Saturday', hours: '9:00 AM - 4:00 PM' },
    { day: 'Sunday', hours: 'Closed' },
  ],
  services: [
    'Orthopedic consultation',
    'Physical therapy and rehabilitation',
    'X-ray and ultrasound',
    'Laboratory and diagnostic services',
  ],
}

export function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2
  return R * 2 * Math.asin(Math.sqrt(a))
}

export function formatDistance(metres) {
  if (metres == null || Number.isNaN(metres)) return 'Distance unavailable'
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`
}

export function estimateTravelTime(metres) {
  if (metres == null || Number.isNaN(metres)) return 'Travel time unavailable'
  const minutes = Math.max(3, Math.round((metres / 1000 / 25) * 60))
  return `${minutes} min estimated drive`
}

export function getPartnerClinic(userLat = null, userLon = null) {
  const distance =
    userLat != null && userLon != null
      ? haversineDistance(userLat, userLon, PARTNER_CLINIC.lat, PARTNER_CLINIC.lon)
      : null

  return {
    ...PARTNER_CLINIC,
    distance,
    distanceText: formatDistance(distance),
    travelTimeText: estimateTravelTime(distance),
  }
}

export async function getClinicDirections(origin, mode = 'driving') {
  const response = await fetch(`${config.API_URL}/api/directions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ origin, mode }),
  })
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(data.error || 'Unable to calculate directions')
    error.code = data.code
    error.status = response.status
    throw error
  }
  return data.route
}

export default {
  PARTNER_CLINIC,
  getPartnerClinic,
  getClinicDirections,
  haversineDistance,
  formatDistance,
  estimateTravelTime,
}
