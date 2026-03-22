/**
 * Facility Service
 * Queries Overpass API directly from the frontend for nearby medical facilities.
 * Falls back to Flask backend if the direct call fails.
 * Categorises each facility into a distinct type with icon, color, and label.
 */

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
const DEFAULT_RADIUS = 5000
const RADII = [5000, 10000, 15000]
const OVERPASS_TIMEOUT = 60000

// ─── Category definitions ────────────────────────────────────────────────────

export const FACILITY_CATEGORIES = {
  hospital: {
    label: 'Hospital',
    icon: '\u{1F3E5}',
    color: '#e53e3e',
    tags: {
      amenity: ['hospital'],
      healthcare: ['hospital'],
    },
  },
  clinic: {
    label: 'Clinic',
    icon: '\u{1F3E8}',
    color: '#3182ce',
    tags: {
      amenity: ['clinic', 'doctors', 'health_post'],
      healthcare: ['clinic', 'doctor', 'centre'],
    },
  },
  pharmacy: {
    label: 'Pharmacy',
    icon: '\u{1F48A}',
    color: '#38a169',
    tags: {
      amenity: ['pharmacy'],
      healthcare: ['pharmacy'],
    },
    knownChains: [
      'mercury drug', 'rose pharmacy', 'generika', 'watsons',
      'south star drug', 'the generics pharmacy', 'tgp',
      'farmacia', 'botica', 'drugstore', 'drug store',
    ],
  },
  dentist: {
    label: 'Dentist',
    icon: '\u{1F9B7}',
    color: '#805ad5',
    tags: {
      amenity: ['dentist'],
      healthcare: ['dentist'],
    },
  },
  maternity: {
    label: 'Maternity / Lying-in',
    icon: '\u{1F931}',
    color: '#d53f8c',
    tags: {
      healthcare: ['maternity'],
      amenity: ['maternity'],
    },
    knownNames: ['lying-in', 'maternity', 'birthing', 'maternal'],
  },
  laboratory: {
    label: 'Laboratory',
    icon: '\u{1F52C}',
    color: '#dd6b20',
    tags: {
      healthcare: ['laboratory', 'sample_collection'],
      amenity: ['laboratory'],
    },
    knownNames: ['laboratory', 'lab', 'diagnostic', 'medilab',
      'hi-precision', "st. luke's lab", 'quest'],
  },
  barangay_health: {
    label: 'Barangay Health Center',
    icon: '\u{1F3DB}\uFE0F',
    color: '#2c7a7b',
    tags: {
      amenity: ['health_post', 'social_facility'],
      healthcare: ['centre', 'health_post'],
    },
    knownNames: ['barangay health', 'health center', 'health centre',
      'rural health', 'rhu', 'bhc', 'bhs'],
  },
}

// Pre-build reverse look-ups: tagValue → categoryKey
const TAG_TO_CATEGORY = {}
for (const [key, cat] of Object.entries(FACILITY_CATEGORIES)) {
  for (const values of Object.values(cat.tags)) {
    for (const v of values) {
      // First match wins (more specific categories defined first)
      if (!TAG_TO_CATEGORY[v]) TAG_TO_CATEGORY[v] = key
    }
  }
}

/**
 * Determine the category for a facility based on its OSM tags and name.
 * Returns { category, label, icon, color }.
 */
export function categorizeFacility(tags) {
  const amenity = (tags.amenity || '').toLowerCase()
  const healthcare = (tags.healthcare || '').toLowerCase()
  const name = (tags.name || tags['name:en'] || '').toLowerCase()

  // 1. Name-based overrides (pharmacy chains, barangay health, maternity, lab)
  const nameOverrides = ['pharmacy', 'barangay_health', 'maternity', 'laboratory']
  for (const key of nameOverrides) {
    const cat = FACILITY_CATEGORIES[key]
    const nameList = cat.knownChains || cat.knownNames || []
    if (nameList.some((n) => name.includes(n))) {
      return { category: key, label: cat.label, icon: cat.icon, color: cat.color }
    }
  }

  // 2. Exact tag match (most reliable)
  for (const tagVal of [amenity, healthcare]) {
    if (tagVal && TAG_TO_CATEGORY[tagVal]) {
      const key = TAG_TO_CATEGORY[tagVal]
      const cat = FACILITY_CATEGORIES[key]
      return { category: key, label: cat.label, icon: cat.icon, color: cat.color }
    }
  }

  // 3. Fallback
  const fallback = FACILITY_CATEGORIES.clinic
  return { category: 'clinic', label: fallback.label, icon: fallback.icon, color: fallback.color }
}

// ─── Doctor-type → facility-category mapping (chatbot integration) ──────────

export const DOCTOR_CATEGORY_MAP = {
  'general practitioner': 'clinic',
  emergency: 'hospital',
  cardiologist: 'hospital',
  dentist: 'dentist',
  pharmacist: 'pharmacy',
  medication: 'pharmacy',
  obstetrician: 'maternity',
  diagnostics: 'laboratory',
  'blood test': 'laboratory',
}

// ─── Haversine distance ─────────────────────────────────────────────────────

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
  return metres < 1000
    ? `${Math.round(metres)} m`
    : `${(metres / 1000).toFixed(1)} km`
}

// ─── Overpass query ─────────────────────────────────────────────────────────

function buildOverpassQuery(lat, lon, radius) {
  return `[out:json][timeout:60];
(
  node["amenity"~"hospital|clinic|doctors|health_post|pharmacy|dentist|laboratory|social_facility|nursing_home|blood_bank"](around:${radius},${lat},${lon});
  way["amenity"~"hospital|clinic|doctors|health_post|pharmacy|dentist|laboratory|social_facility|nursing_home|blood_bank"](around:${radius},${lat},${lon});
  relation["amenity"~"hospital|clinic|pharmacy"](around:${radius},${lat},${lon});
  node["healthcare"](around:${radius},${lat},${lon});
  way["healthcare"](around:${radius},${lat},${lon});
  node["building"="hospital"](around:${radius},${lat},${lon});
  way["building"="hospital"](around:${radius},${lat},${lon});
);
out center tags;`
}

function parseFacilities(data, userLat, userLon) {
  const elements = data.elements || []
  const seen = new Set()
  const facilities = []

  for (const el of elements) {
    const tags = el.tags || {}
    const lat = el.lat ?? el.center?.lat
    const lon = el.lon ?? el.center?.lon
    if (lat == null || lon == null) continue

    const id = el.id
    if (seen.has(id)) continue
    seen.add(id)

    const { category, label, icon, color } = categorizeFacility(tags)
    const name = tags.name || tags['name:en'] || tags.operator || `${label} (unnamed)`
    const street = tags['addr:street'] || ''
    const city = tags['addr:city'] || ''
    const address = [street, city].filter(Boolean).join(', ') || 'Address not available'
    const openingHours = tags.opening_hours || null
    const phone = tags.phone || tags['contact:phone'] || null

    const distance = userLat != null ? haversineDistance(userLat, userLon, lat, lon) : null

    facilities.push({
      id, name, lat, lon, address, openingHours, phone,
      category, categoryLabel: label, categoryIcon: icon, categoryColor: color,
      distance,
    })
  }

  // Sort by distance (nearest first)
  if (userLat != null) {
    facilities.sort((a, b) => a.distance - b.distance)
  }

  return facilities
}

// ─── API callers ────────────────────────────────────────────────────────────

async function queryOverpass(lat, lon, radius) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT)

  try {
    const query = buildOverpassQuery(lat, lon, radius)
    const res = await fetch(OVERPASS_URL, {
      method: 'POST',
      body: 'data=' + encodeURIComponent(query),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: controller.signal,
    })
    clearTimeout(timer)

    if (!res.ok) throw new Error(`Overpass API error: ${res.status}`)
    const data = await res.json()
    console.log('Overpass raw response:', data)
    console.log('Total elements found:', data.elements?.length)
    return parseFacilities(data, lat, lon)
  } catch (err) {
    clearTimeout(timer)
    throw err
  }
}

/**
 * Find nearby medical facilities with progressive radius retry.
 * Calls Overpass API directly — no Flask dependency.
 */
export async function findNearbyFacilities(lat, lon, initialRadius = DEFAULT_RADIUS, onStatusChange) {
  const radii = RADII.filter((r) => r >= initialRadius)
  if (radii[0] !== initialRadius) radii.unshift(initialRadius)

  for (const radius of radii) {
    if (radius > radii[0] && onStatusChange) {
      onStatusChange(`Searching within ${radius / 1000}km...`)
    }

    try {
      const facilities = await queryOverpass(lat, lon, radius)
      console.log(`Overpass: ${facilities.length} facilities within ${radius}m`)
      if (facilities.length > 0) {
        return { facilities, radiusUsed: radius }
      }
    } catch (err) {
      console.warn(`Overpass failed at ${radius}m:`, err)
      if (err.name === 'AbortError') {
        throw new Error('TIMEOUT')
      }
    }
  }

  return { facilities: [], radiusUsed: radii[radii.length - 1] }
}

export default {
  findNearbyFacilities, FACILITY_CATEGORIES, categorizeFacility,
  haversineDistance, formatDistance, DOCTOR_CATEGORY_MAP,
}
