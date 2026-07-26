import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { CalendarCheck, CalendarDays, Clock3, Loader2, MapPin, Navigation, Phone } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useAdminSessionStatus } from '../hooks/useCustomHooks'
import { getPartnerClinic } from '../services/facilityService'
import './pages.css'

const clinicIcon = new L.Icon({
  iconUrl:
    'data:image/svg+xml;base64,' +
    btoa(`
      <svg width="40" height="40" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
        <circle cx="20" cy="20" r="18" fill="#0f766e" stroke="white" stroke-width="3"/>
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

  const clinic = useMemo(
    () => getPartnerClinic(userLocation?.lat, userLocation?.lon),
    [userLocation],
  )

  const center = [clinic.lat, clinic.lon]
  const directionsUrl = userLocation
    ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lon}&destination=${clinic.lat},${clinic.lon}`
    : `https://www.google.com/maps/dir/?api=1&destination=${clinic.lat},${clinic.lon}`

  return (
    <div className="page page--map page--clinic">
      <div className="map-header">
        <div className="map-header__icon"><MapPin size={24} /></div>
        <h1 className="map-header__title">Partner Orthopedic Clinic</h1>
      </div>

      <div className="clinic-map">
        <MapContainer center={center} zoom={15} style={{ height: '100%', width: '100%' }}>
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
            <p className="clinic-card__eyebrow">Orthopedic care access</p>
            <h2>{clinic.name}</h2>
            <p>{clinic.address}</p>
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
            <span>{clinic.distanceText}</span>
            <span>{clinic.travelTimeText}</span>
          </div>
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
            <CalendarDays size={18} />
            <h2>Doctor Availability</h2>
          </div>
          <div className="schedule-list">
            {clinic.schedule.map((slot) => (
              <div className="schedule-row" key={slot.day}>
                <span>{slot.day}</span>
                <strong>{slot.hours}</strong>
                <small>{slot.status}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="clinic-card">
          <div className="clinic-section-title">
            <Clock3 size={18} />
            <h2>Clinic Services</h2>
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
