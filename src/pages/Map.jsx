import { useState, useEffect, useRef, useCallback, useMemo, memo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import { MapPin, AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  findNearbyFacilities,
  FACILITY_CATEGORIES,
  formatDistance,
} from '../services/facilityService'
import './pages.css'

// ─── Custom icons ───────────────────────────────────────────────────────────

const userIcon = new L.Icon({
  iconUrl:
    'data:image/svg+xml;base64,' +
    btoa(`
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#0f766e" stroke="white" stroke-width="2"/>
      <circle cx="12" cy="12" r="4" fill="white"/>
    </svg>
  `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12],
})

const markerCache = {}

function createCategoryMarker(category) {
  if (markerCache[category]) return markerCache[category]
  const cat = FACILITY_CATEGORIES[category] || FACILITY_CATEGORIES.clinic
  const icon = L.divIcon({
    html: `<div style="
      width:36px;height:36px;border-radius:50%;
      background:${cat.color}26;border:2px solid ${cat.color};
      display:flex;align-items:center;justify-content:center;
      font-size:18px;box-shadow:0 2px 6px rgba(0,0,0,0.2);
    ">${cat.icon}</div>`,
    className: '',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -20],
  })
  markerCache[category] = icon
  return icon
}

// ─── Constants ──────────────────────────────────────────────────────────────

const RADIUS_OPTIONS = [
  { label: '1 km', value: 1000 },
  { label: '3 km', value: 3000 },
  { label: '5 km', value: 5000 },
  { label: '10 km', value: 10000 },
  { label: '15 km', value: 15000 },
]

// ─── Memoized filter bar ────────────────────────────────────────────────────

const FilterBar = memo(function FilterBar({ categories, activeFilter, onFilterChange, facilityCounts }) {
  const barRef = useRef(null)

  const handleWheel = useCallback((e) => {
    if (barRef.current) {
      e.preventDefault()
      barRef.current.scrollLeft += e.deltaY
    }
  }, [])

  const totalCount = useMemo(
    () => Object.values(facilityCounts).reduce((a, b) => a + b, 0),
    [facilityCounts],
  )

  return (
    <div
      ref={barRef}
      onWheel={handleWheel}
      style={{
        width: '100%',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
        msOverflowStyle: 'none',
        scrollbarWidth: 'none',
      }}
    >
      <div style={{
        display: 'flex',
        flexWrap: 'nowrap',
        gap: '8px',
        padding: '8px 12px',
        width: 'max-content',
      }}>
        <button
          onClick={() => onFilterChange('all')}
          style={{
            flexShrink: 0,
            whiteSpace: 'nowrap',
            padding: '6px 14px',
            borderRadius: '999px',
            border: '2px solid #888',
            background: activeFilter === 'all' ? '#888' : 'transparent',
            color: activeFilter === 'all' ? '#fff' : '#888',
            fontWeight: activeFilter === 'all' ? '600' : '400',
            fontSize: '13px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            userSelect: 'none',
          }}
        >
          All ({totalCount})
        </button>

        {Object.entries(categories).map(([key, cat]) => (
          <button
            key={key}
            onClick={() => onFilterChange(key)}
            style={{
              flexShrink: 0,
              whiteSpace: 'nowrap',
              padding: '6px 14px',
              borderRadius: '999px',
              border: `2px solid ${cat.color}`,
              background: activeFilter === key ? cat.color : 'transparent',
              color: activeFilter === key ? '#fff' : cat.color,
              fontWeight: activeFilter === key ? '600' : '400',
              fontSize: '13px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              userSelect: 'none',
            }}
          >
            {cat.icon} {cat.label}
            {facilityCounts[key] ? ` (${facilityCounts[key]})` : ''}
          </button>
        ))}
      </div>
    </div>
  )
})

// ─── Map controller ─────────────────────────────────────────────────────────

function MapController({ center }) {
  const map = useMap()
  useEffect(() => {
    if (center) map.setView(center, 15)
  }, [center, map])
  return null
}

// ─── Component ──────────────────────────────────────────────────────────────

function Map() {
  const [searchParams] = useSearchParams()
  const initialFilter = searchParams.get('category') || 'all'

  const [userLat, setUserLat] = useState(null)
  const [userLon, setUserLon] = useState(null)
  const [locationReady, setLocationReady] = useState(false)
  const [locationError, setLocationError] = useState(null)
  const [facilities, setFacilities] = useState([])
  const [loading, setLoading] = useState(false)
  const [searchStatus, setSearchStatus] = useState('')
  const [error, setError] = useState(null)
  const [selectedRadius, setSelectedRadius] = useState(5000)
  const [activeFilter, setActiveFilter] = useState(initialFilter)
  const mapRef = useRef(null)

  // ── Derived data ────────────────────────────────────────────────────────

  const categoryCounts = useMemo(() => {
    const counts = {}
    for (const f of facilities) {
      counts[f.category] = (counts[f.category] || 0) + 1
    }
    return counts
  }, [facilities])

  const filteredFacilities = useMemo(() => {
    if (activeFilter === 'all') return facilities
    return facilities.filter((f) => f.category === activeFilter)
  }, [facilities, activeFilter])

  const groupedFacilities = useMemo(() => {
    const groups = {}
    for (const f of filteredFacilities) {
      if (!groups[f.category]) groups[f.category] = []
      groups[f.category].push(f)
    }
    return groups
  }, [filteredFacilities])

  // ── Search with explicit coordinates (never reads lat/lon from state) ──

  const searchFacilitiesWithCoords = useCallback(async (lat, lon, searchRadius) => {
    if (lat === null || lon === null || isNaN(lat) || isNaN(lon)) {
      setError('Location not available. Please reload and allow location access.')
      return
    }

    console.log('Searching:', { searchRadius, lat, lon })

    try {
      setLoading(true)
      setError(null)
      setSearchStatus('')
      setFacilities([])

      const { facilities: results } = await findNearbyFacilities(
        lat, lon, searchRadius,
        (status) => setSearchStatus(status),
      )

      setFacilities(results)
      setSearchStatus('')

      if (results.length === 0) {
        setError(
          searchRadius >= 15000
            ? 'No facilities found within 15 km. This area may have limited OpenStreetMap data. Try searching at a larger radius or check Google Maps for nearby facilities.'
            : 'No facilities found nearby. Try increasing the search radius.',
        )
      }
    } catch (err) {
      console.error('Facility search error:', err)
      if (err.message === 'TIMEOUT') {
        setError('Search timed out. The map service may be busy — please try again.')
      } else {
        setError('Failed to load facilities. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  // Convenience wrapper that uses current state coords
  const searchFacilities = useCallback(async (searchRadius) => {
    if (userLat === null || userLon === null) return
    await searchFacilitiesWithCoords(userLat, userLon, searchRadius)
  }, [userLat, userLon, searchFacilitiesWithCoords])

  // ── Geolocation — real GPS only, no hardcoded fallback ─────────────────

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lon = pos.coords.longitude
        console.log('GPS location acquired:', lat, lon)
        setUserLat(lat)
        setUserLon(lon)
        setLocationReady(true)
        setLocationError(null)
      },
      (err) => {
        console.error('Geolocation error:', err.code, err.message)
        setLocationReady(false)
        setLocationError(
          err.code === 1
            ? 'Location permission denied. Please allow location access and reload.'
            : err.code === 2
              ? 'Location unavailable. Please check your device GPS.'
              : 'Location request timed out. Please try again.',
        )
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    )
  }, [])

  // ── Handlers ───────────────────────────────────────────────────────────

  const openDirections = (facility) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${facility.lat},${facility.lon}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const openOSMPage = (facility) => {
    const url = `https://www.openstreetmap.org/node/${facility.id}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const handleRadiusChange = (newRadius) => {
    setSelectedRadius(newRadius)
    searchFacilities(newRadius)
  }

  const handleFindNearMe = () => {
    setLoading(true)
    setError(null)

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const freshLat = pos.coords.latitude
        const freshLon = pos.coords.longitude
        console.log('Fresh GPS:', freshLat, freshLon)
        setUserLat(freshLat)
        setUserLon(freshLon)
        searchFacilitiesWithCoords(freshLat, freshLon, selectedRadius)
      },
      (err) => {
        console.error('Re-acquire GPS failed:', err)
        // Fall back to last known location
        searchFacilities(selectedRadius)
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    )
  }

  // ── Early returns for location states ──────────────────────────────────

  if (locationError) {
    return (
      <div className="page page--map">
        <div style={{ padding: '24px', textAlign: 'center' }}>
          <p style={{ fontSize: '32px' }}>📍</p>
          <p style={{ fontWeight: '600', marginBottom: '8px' }}>Location Required</p>
          <p style={{ color: '#666', marginBottom: '16px' }}>{locationError}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: '#0f766e', color: '#fff', border: 'none',
              borderRadius: '8px', padding: '10px 20px', cursor: 'pointer',
            }}
          >
            Try Again
          </button>
        </div>
      </div>
    )
  }

  if (!locationReady) {
    return (
      <div className="page page--map">
        <div style={{ padding: '24px', textAlign: 'center' }}>
          <Loader2 size={32} className="spinning" />
          <p style={{ marginTop: '12px' }}>📍 Getting your location...</p>
        </div>
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      overflow: 'hidden',
      backgroundColor: '#f8f9fa',
    }}>
      {/* Section 1 — Header (fixed height) */}
      <div className="map-header" style={{ flexShrink: 0 }}>
        <div className="map-header__icon"><MapPin size={24} /></div>
        <h1 className="map-header__title">Find Facilities</h1>
      </div>

      {/* Radius selector — fixed height (placed strictly below header per request) */}
      <div className="radius-selector" style={{ flexShrink: 0 }}>
        {RADIUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => handleRadiusChange(opt.value)}
            disabled={loading}
            style={{
              background: selectedRadius === opt.value ? '#0f766e' : 'transparent',
              color: selectedRadius === opt.value ? '#fff' : '#0f766e',
              border: '2px solid #0f766e',
              borderRadius: '999px',
              padding: '4px 12px',
              flexShrink: 0,
              whiteSpace: 'nowrap',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontWeight: 600,
              fontSize: '13px',
              opacity: loading ? 0.5 : 1,
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Filter bar — fixed height, scrollable horizontally */}
      <div style={{ flexShrink: 0 }}>
        <FilterBar
          categories={FACILITY_CATEGORIES}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          facilityCounts={categoryCounts}
        />
      </div>

      {/* Section 2 — Map (fixed height, 35vh) */}
      <div style={{
        flexShrink: 0,
        height: '35vh',
        position: 'relative',
        zIndex: 1,
      }}>
        <MapContainer
          center={[userLat, userLon]}
          zoom={15}
          style={{ height: '100%', width: '100%' }}
          ref={mapRef}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController center={[userLat, userLon]} />

          <Marker position={[userLat, userLon]} icon={userIcon}>
            <Popup>
              <div className="popup-content">
                <strong>You are here</strong><br />
                <small>{userLat.toFixed(6)}, {userLon.toFixed(6)}</small>
              </div>
            </Popup>
          </Marker>

          {filteredFacilities.map((f) => (
            <Marker key={f.id} position={[f.lat, f.lon]} icon={createCategoryMarker(f.category)}>
              <Popup>
                <div className="popup-content">
                  <span className="popup-badge" style={{ background: f.categoryColor }}>
                    {f.categoryIcon} {f.categoryLabel}
                  </span>
                  <h4 style={{
                    fontStyle: f.hasName ? 'normal' : 'italic',
                    color: f.hasName ? undefined : '#666',
                  }}>{f.name}</h4>
                  <p>{f.hasAddress ? f.address : 'Address not available on OpenStreetMap'}</p>
                  {f.openingHours && (
                    <p><strong>Hours:</strong> {f.openingHours}</p>
                  )}
                  {f.phone && (
                    <p><strong>Phone:</strong> {f.phone}</p>
                  )}
                  <div className="popup-actions">
                    <button className="directions-btn" onClick={() => openDirections(f)}>
                      🗺 Get Directions
                    </button>
                    <button className="directions-btn directions-btn--secondary" onClick={() => openOSMPage(f)}>
                      📋 More Info
                    </button>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Find Near Me button — absolute inside map */}
        <button
          className="find-near-me-btn"
          onClick={handleFindNearMe}
          disabled={loading}
          aria-label="Find facilities near me"
          style={{
            position: 'absolute',
            bottom: '12px',
            right: '12px',
            zIndex: 1000,
          }}
        >
          {loading ? <Loader2 size={20} className="spinning" /> : <RefreshCw size={20} />}
          {loading ? 'Searching...' : 'Find Near Me'}
        </button>
      </div>

      {/* Status messages — between map and list */}
      {searchStatus && (
        <div className="location-info location-info--info" style={{ flexShrink: 0 }}>
          <Loader2 size={16} className="spinning" />
          <p>{searchStatus}</p>
        </div>
      )}

      {error && !searchStatus && (
        <div className="location-info location-info--error" style={{ flexShrink: 0 }}>
          <AlertCircle size={20} />
          <p>{error}</p>
          {error.includes('OpenStreetMap data') && (
            <a
              href={`https://www.google.com/maps/search/hospital/@${userLat},${userLon},13z`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-block', marginTop: '12px',
                padding: '10px 20px', background: '#4285f4',
                color: '#fff', borderRadius: '8px', textDecoration: 'none',
              }}
            >
              Search on Google Maps instead
            </a>
          )}
        </div>
      )}

      {/* Section 3 — Facility List (fills remaining space, ONLY this scrolls) */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch',
        padding: '12px 16px',
      }}>
        <h2 style={{
          margin: '0 0 12px 0',
          fontSize: '16px',
          fontWeight: 700,
          color: '#1a1a2e',
        }}>
          Nearby Facilities ({filteredFacilities.length})
        </h2>

        {loading && facilities.length === 0 ? (
          <div className="facilities-loading">
            <Loader2 size={24} className="spinning" />
            <p>Searching for facilities...</p>
          </div>
        ) : filteredFacilities.length > 0 ? (
          Object.entries(groupedFacilities).map(([catKey, group]) => {
            const cat = FACILITY_CATEGORIES[catKey] || FACILITY_CATEGORIES.clinic
            return (
              <div key={catKey} className="facility-group">
                <h3 className="facility-group__header" style={{ color: cat.color }}>
                  {cat.icon} {cat.label} ({group.length})
                </h3>
                {group.map((facility) => (
                  <div
                    key={facility.id}
                    className="facility-card"
                    onClick={() => openDirections(facility)}
                  >
                    <div className="facility-card__header">
                      <div className="facility-card__title-row">
                        <span className="facility-card__icon">{facility.categoryIcon}</span>
                        <h3 className="facility-card__name" style={{
                          fontStyle: facility.hasName ? 'normal' : 'italic',
                          color: facility.hasName ? undefined : '#888',
                        }}>{facility.name}</h3>
                      </div>
                      <span
                        className="facility-card__type"
                        style={{ background: facility.categoryColor }}
                      >
                        {facility.categoryLabel}
                      </span>
                    </div>

                    <div className="facility-card__meta">
                      <p className="facility-card__address">
                        {facility.hasAddress ? facility.address : 'Address not available on OpenStreetMap'}
                      </p>
                      {facility.distance != null && (
                        <span className="facility-card__distance">
                          {formatDistance(facility.distance)}
                        </span>
                      )}
                    </div>

                    <div className="facility-card__footer">
                      <button
                        className="facility-card__btn"
                        aria-label={`Get directions to ${facility.name}`}
                      >
                        Get Directions &rarr;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          })
        ) : (
          !loading && (
            <div className="facilities-empty">
              <p>No facilities found in this area.</p>
              {error && error.includes('OpenStreetMap data') && (
                <a
                  href={`https://www.google.com/maps/search/hospital/@${userLat},${userLon},13z`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-block', marginTop: '8px', marginBottom: '12px',
                    padding: '10px 20px', background: '#4285f4',
                    color: '#fff', borderRadius: '8px', textDecoration: 'none',
                  }}
                >
                  Search on Google Maps instead
                </a>
              )}
              <button
                className="retry-btn"
                onClick={() => searchFacilities(selectedRadius)}
                disabled={loading}
              >
                Try Again
              </button>
            </div>
          )
        )}
      </div>
    </div>
  )
}

export default Map
