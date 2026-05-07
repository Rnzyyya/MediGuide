export const PARTNER_CLINIC = {
  id: 'partner-orthopedic-clinic',
  name: import.meta.env.VITE_PARTNER_CLINIC_NAME || 'Partner Orthopedic Clinic',
  doctor: import.meta.env.VITE_PARTNER_DOCTOR_NAME || 'Orthopedic Specialist',
  address: import.meta.env.VITE_PARTNER_CLINIC_ADDRESS || 'Clinic address to be finalized',
  phone: import.meta.env.VITE_PARTNER_CLINIC_PHONE || 'Contact number to be finalized',
  lat: Number(import.meta.env.VITE_PARTNER_CLINIC_LAT || 14.5995),
  lon: Number(import.meta.env.VITE_PARTNER_CLINIC_LON || 120.9842),
  schedule: [
    { day: 'Monday', hours: '9:00 AM - 4:00 PM', status: 'Available' },
    { day: 'Wednesday', hours: '9:00 AM - 4:00 PM', status: 'Available' },
    { day: 'Friday', hours: '9:00 AM - 4:00 PM', status: 'Available' },
    { day: 'Saturday', hours: 'By appointment', status: 'Limited slots' },
  ],
  services: [
    'Orthopedic consultation',
    'Joint, muscle, and bone assessment',
    'Sports injury evaluation',
    'Back, neck, shoulder, knee, and ankle concerns',
    'Referral guidance for imaging or rehabilitation when needed',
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

export default {
  PARTNER_CLINIC,
  getPartnerClinic,
  haversineDistance,
  formatDistance,
  estimateTravelTime,
}
