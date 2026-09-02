import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  Clock3,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Stethoscope,
} from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useAdminSessionStatus } from '../hooks/useCustomHooks'
import { listSchedules } from '../services/appointmentService'
import { getPartnerClinic } from '../services/facilityService'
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

function Map() {
  const isAdmin = useAdminSessionStatus()
  const [userLocation, setUserLocation] = useState(null)
  const [locationState, setLocationState] = useState('loading')
  const [liveSchedules, setLiveSchedules] = useState([])
  const [scheduleState, setScheduleState] = useState('loading')

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationState('unavailable')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        })
        setLocationState('ready')
      },
      () => setLocationState('blocked'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    )
  }, [])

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
  const directionsUrl = userLocation
    ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lon}&destination=${clinic.lat},${clinic.lon}`
    : `https://www.google.com/maps/dir/?api=1&destination=${clinic.lat},${clinic.lon}`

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
        <div className="map-header__icon"><MapPin size={24} /></div>
        <div>
          <p className="map-header__eyebrow">OrthoGuide partner clinic</p>
          <h1 className="map-header__title">AIC Health Hub San Pablo</h1>
        </div>
      </div>

      <div className="clinic-map">
        <MapContainer center={center} zoom={17} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={center} icon={clinicIcon}>
            <Popup>
              <strong>{clinic.name}</strong><br />
              {clinic.address}
            </Popup>
          </Marker>
          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lon]} icon={userIcon}>
              <Popup>You are here</Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      <div className="clinic-panel">
        <section className="clinic-card clinic-card--primary">
          <div>
            <p className="clinic-card__eyebrow">Official partner clinic</p>
            <h2>{clinic.name}</h2>
            <p className="clinic-card__address"><MapPin size={15} /> {clinic.address}</p>
            <p className="clinic-card__contact"><Phone size={15} /> {clinic.phoneDisplay}</p>
          </div>

          <div className="clinic-actions">
            <a className="clinic-action" href={directionsUrl} target="_blank" rel="noopener noreferrer">
              <Navigation size={18} />
              Directions
            </a>
            <a className="clinic-action clinic-action--secondary" href={`tel:${clinic.phone}`}>
              <Phone size={18} />
              Call
            </a>
            {!isAdmin && (
              <Link className="clinic-action clinic-action--secondary" to="/appointments">
                <CalendarCheck size={18} />
                Book
              </Link>
            )}
          </div>

          <div className="clinic-stats">
            <span><MapPin size={16} /> {clinic.distanceText}</span>
            <span><Clock3 size={16} /> {clinic.travelTimeText}</span>
          </div>

          <a className="clinic-website-link" href={clinic.website} target="_blank" rel="noopener noreferrer">
            View official clinic information <ExternalLink size={15} />
          </a>
        </section>

        {locationState === 'loading' && (
          <div className="clinic-notice">
            <Loader2 size={16} className="spinning" />
            Getting your location for distance and travel estimate.
          </div>
        )}

        {locationState === 'blocked' && (
          <div className="clinic-notice clinic-notice--warning">
            Location access is off. Directions will open using the clinic as the destination.
          </div>
        )}

        <section className="clinic-card">
          <div className="clinic-section-title">
            <Stethoscope size={18} />
            <div>
              <h2>Orthopedic Availability</h2>
              <p>{clinic.doctor}</p>
            </div>
          </div>
          <div className="schedule-list">
            {scheduleState === 'loading' && (
              <div className="schedule-loading"><Loader2 size={16} className="spinning" /> Loading clinic slots...</div>
            )}
            {scheduleState === 'ready' && liveSchedules.length > 0
              ? liveSchedules.map((slot) => (
                  <div className="schedule-row" key={slot.id}>
                    <span>{dateLabel(slot.schedule_date)}</span>
                    <strong>{timeLabel(slot.start_time)} - {timeLabel(slot.end_time)}</strong>
                    <small>{slot.slot_label || 'Available for booking'}</small>
                  </div>
                ))
              : scheduleState !== 'loading' && clinic.schedule.map((slot) => (
                  <div className="schedule-row" key={slot.day}>
                    <span>{slot.day}</span>
                    <strong>{slot.hours}</strong>
                    <small>{slot.status}</small>
                  </div>
                ))}
          </div>
          <p className="clinic-schedule-note">
            Physician and schedule details will be added after clinic confirmation. Call AIC before visiting.
          </p>
        </section>

        <section className="clinic-card clinic-card--compact">
          <div className="clinic-section-title">
            <Building2 size={18} />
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
            <CalendarDays size={18} />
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
