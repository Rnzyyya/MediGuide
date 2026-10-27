import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  Car,
  Clock3,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Route,
  Stethoscope,
} from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useAdminSessionStatus } from '../hooks/useCustomHooks'
import { listSchedules } from '../services/appointmentService'
import {
  formatDistance,
  getClinicDirections,
  getPartnerClinic,
} from '../services/facilityService'
import './pages.css'

const clinicIcon = new L.Icon({
  iconUrl:
    'data:image/svg+xml;base64,' +
    btoa(`
      <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
        <circle cx="20" cy="20" r="18" fill="#1769aa" stroke="white" stroke-width="3"/>
        <path d="M20 10v20M10 20h20" stroke="white" stroke-width="5" stroke-linecap="round"/>
      </svg>
    `),
  iconSize: [40, 40],
  iconAnchor: [20, 20],
  popupAnchor: [0, -20],
})

const userIcon = new L.Icon({
  iconUrl:
    'data:image/svg+xml;base64,' +
    btoa(`
      <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" fill="#2563eb" stroke="white" stroke-width="2"/>
        <circle cx="12" cy="12" r="4" fill="white"/>
      </svg>
    `),
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -12],
})

function formatDuration(seconds) {
  const minutes = Math.max(1, Math.round(Number(seconds || 0) / 60))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining ? `${hours} hr ${remaining} min` : `${hours} hr`
}

function RouteViewport({ positions }) {
  const map = useMap()

  useEffect(() => {
    if (positions.length < 2) return
    map.fitBounds(L.latLngBounds(positions), { padding: [36, 36] })
  }, [map, positions])

  return null
}

function AccessibleMapSemantics() {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    container.setAttribute('role', 'region')
    container.setAttribute('aria-label', 'AIC Health Hub San Pablo location map')

    return () => {
      container.removeAttribute('role')
      container.removeAttribute('aria-label')
    }
  }, [map])

  return null
}

function Map() {
  const isAdmin = useAdminSessionStatus()
  const [userLocation, setUserLocation] = useState(null)
  const [routeMode, setRouteMode] = useState('driving')
  const [route, setRoute] = useState(null)
  const [routeState, setRouteState] = useState('idle')
  const [routeError, setRouteError] = useState('')
  const [liveSchedules, setLiveSchedules] = useState([])
  const [scheduleState, setScheduleState] = useState('loading')

  useEffect(() => {
    let isCurrent = true

    listSchedules({ availableOnly: true })
      .then((data) => {
        if (!isCurrent) return
        setLiveSchedules((data.schedules || []).slice(0, 6))
        setScheduleState('ready')
      })
      .catch(() => {
        if (!isCurrent) return
        setScheduleState('fallback')
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const clinic = useMemo(
    () => getPartnerClinic(userLocation?.lat, userLocation?.lon),
    [userLocation],
  )

  const center = [clinic.lat, clinic.lon]
  const routePositions = useMemo(
    () => (route?.coordinates || []).map(([lon, lat]) => [lat, lon]),
    [route],
  )

  const locateUser = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is not supported by this browser.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        lat: position.coords.latitude,
        lon: position.coords.longitude,
      }),
      () => reject(new Error('Allow location access to calculate your route.')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  })

  async function loadDirections(mode = routeMode, refreshLocation = false) {
    setRouteState('loading')
    setRouteError('')
    try {
      const origin = !refreshLocation && userLocation
        ? userLocation
        : await locateUser()
      setUserLocation(origin)
      const nextRoute = await getClinicDirections(origin, mode)
      setRoute(nextRoute)
      setRouteState('ready')
    } catch (error) {
      setRouteState('error')
      setRouteError(error.message || 'Unable to calculate directions. Please try again.')
    }
  }

  function changeRouteMode(mode) {
    setRouteMode(mode)
    if (userLocation) loadDirections(mode)
  }

  const dateLabel = (value) => new Intl.DateTimeFormat('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${value}T00:00:00`))

  const timeLabel = (value) => {
    if (!value) return ''
    const [hours, minutes] = value.slice(0, 5).split(':').map(Number)
    return new Intl.DateTimeFormat('en-PH', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(2000, 0, 1, hours, minutes))
  }

  return (
    <div className="page page--map page--clinic">
      <div className="map-header">
        <div className="map-header__icon"><MapPin size={24} aria-hidden="true" /></div>
        <div>
          <p className="map-header__eyebrow">OrthoGuide partner clinic</p>
          <h1 className="map-header__title">AIC Health Hub San Pablo</h1>
        </div>
      </div>

      <div className="clinic-map">
        <MapContainer center={center} zoom={17} style={{ height: '100%', width: '100%' }}>
          <AccessibleMapSemantics />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={center} icon={clinicIcon} alt={`${clinic.name} location`}>
            <Popup>
              <strong>{clinic.name}</strong><br />
              {clinic.address}
            </Popup>
          </Marker>
          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lon]} icon={userIcon} alt="Your current location">
              <Popup>You are here</Popup>
            </Marker>
          )}
          {routePositions.length > 1 && (
            <>
              <Polyline
                positions={routePositions}
                pathOptions={{ color: '#1769aa', weight: 6, opacity: 0.9 }}
              />
              <RouteViewport positions={routePositions} />
            </>
          )}
        </MapContainer>
      </div>

      <div className="clinic-panel">
        <section className="clinic-card clinic-card--primary">
          <div>
            <p className="clinic-card__eyebrow">Official partner clinic</p>
            <h2>{clinic.name}</h2>
            <p className="clinic-card__address"><MapPin size={15} aria-hidden="true" /> {clinic.address}</p>
            <p className="clinic-card__contact"><Phone size={15} aria-hidden="true" /> {clinic.phoneDisplay}</p>
          </div>

          <div className="clinic-actions">
            <button
              className="clinic-action"
              type="button"
              onClick={() => loadDirections(routeMode, true)}
              disabled={routeState === 'loading'}
            >
              {routeState === 'loading'
                ? <Loader2 size={18} className="spinning" aria-hidden="true" />
                : <Navigation size={18} aria-hidden="true" />}
              {routeState === 'loading' ? 'Calculating' : 'Get directions'}
            </button>
            <a className="clinic-action clinic-action--secondary" href={`tel:${clinic.phone}`}>
              <Phone size={18} aria-hidden="true" />
              Call
            </a>
            {!isAdmin && (
              <Link className="clinic-action clinic-action--secondary" to="/appointments">
                <CalendarCheck size={18} aria-hidden="true" />
                Book
              </Link>
            )}
          </div>

          {route && (
            <div className="clinic-stats">
              <span><MapPin size={16} aria-hidden="true" /> {formatDistance(route.distance_m)}</span>
              <span><Clock3 size={16} aria-hidden="true" /> {formatDuration(route.duration_s)}</span>
            </div>
          )}

          <a className="clinic-website-link" href={clinic.website} target="_blank" rel="noopener noreferrer">
            View official clinic information <ExternalLink size={15} aria-hidden="true" />
          </a>
        </section>

        {routeState === 'error' && (
          <div className="clinic-notice clinic-notice--warning">
            {routeError}
          </div>
        )}

        <section className="clinic-card clinic-directions">
          <div className="clinic-section-title">
            <Route size={18} aria-hidden="true" />
            <h2>Directions</h2>
          </div>

          <div className="route-mode" role="group" aria-label="Travel mode">
            <button
              type="button"
              className={routeMode === 'driving' ? 'is-active' : ''}
              aria-pressed={routeMode === 'driving'}
              onClick={() => changeRouteMode('driving')}
              disabled={routeState === 'loading'}
            >
              <Car size={17} aria-hidden="true" /> Driving
            </button>
            <button
              type="button"
              className={routeMode === 'walking' ? 'is-active' : ''}
              aria-pressed={routeMode === 'walking'}
              onClick={() => changeRouteMode('walking')}
              disabled={routeState === 'loading'}
            >
              <Footprints size={17} aria-hidden="true" /> Walking
            </button>
          </div>

          {routeState === 'idle' && (
            <p className="route-empty">Use your current location to view the route to the clinic.</p>
          )}
          {routeState === 'loading' && (
            <div className="schedule-loading">
              <Loader2 size={16} className="spinning" aria-hidden="true" /> Calculating the best route...
            </div>
          )}
          {routeState === 'ready' && route && (
            <ol className="route-steps">
              {route.steps.map((step, index) => (
                <li key={`${index}-${step.instruction}`}>
                  <span>{index + 1}</span>
                  <div>
                    <strong>{step.instruction}</strong>
                    <small>{formatDistance(step.distance_m)}</small>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="clinic-card">
          <div className="clinic-section-title">
            <Stethoscope size={18} aria-hidden="true" />
            <div>
              <h2>Orthopedic Availability</h2>
              <p>{clinic.doctor}</p>
            </div>
          </div>
          <div className="schedule-list" role="group" aria-label="Regular orthopedic hours">
            {clinic.schedule.map((slot) => (
              <div className="schedule-row" key={slot.day}>
                <span>{slot.day}</span>
                <strong>{slot.hours}</strong>
                <small>{slot.status}</small>
              </div>
            ))}
          </div>
          <div className="schedule-list" role="group" aria-label="Published appointment dates">
            {scheduleState === 'loading' && (
              <div className="schedule-loading"><Loader2 size={16} className="spinning" aria-hidden="true" /> Loading clinic slots...</div>
            )}
            {scheduleState === 'ready' && liveSchedules.map((slot) => (
                  <div className="schedule-row" key={slot.id}>
                    <span>{dateLabel(slot.schedule_date)}</span>
                    <strong>{timeLabel(slot.start_time)} - {timeLabel(slot.end_time)}</strong>
                    <small>{slot.doctor_name || slot.slot_label || 'Available for booking'}</small>
                  </div>
                ))}
            {scheduleState === 'ready' && liveSchedules.length === 0 && (
              <p className="clinic-schedule-note">No appointment dates are currently published.</p>
            )}
            {scheduleState === 'fallback' && (
              <p className="clinic-schedule-note">Published availability is unavailable. Call the clinic to confirm.</p>
            )}
          </div>
          <p className="clinic-schedule-note">
            Orthopedic hours are in Manila time and may differ from general clinic hours. Confirm your appointment before visiting.
          </p>
        </section>

        <section className="clinic-card clinic-card--compact">
          <div className="clinic-section-title">
            <Building2 size={18} aria-hidden="true" />
            <h2>Clinic Hours</h2>
          </div>
          <div className="clinic-hours-list">
            {clinic.clinicHours.map((slot) => (
              <div key={slot.day}>
                <span>{slot.day}</span>
                <strong>{slot.hours}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="clinic-card">
          <div className="clinic-section-title">
            <CalendarDays size={18} aria-hidden="true" />
            <h2>Orthopedic Support Services</h2>
          </div>
          <ul className="service-list">
            {clinic.services.map((service) => (
              <li key={service}>{service}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

export default Map
