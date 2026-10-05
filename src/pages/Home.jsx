import { Bone, Building2, CalendarCheck, CalendarDays, ClipboardList, MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAdminSessionStatus } from '../hooks/useCustomHooks'
import './pages.css'

function Home() {
  const isAdmin = useAdminSessionStatus()

  return (
    <div className="page page--home">
      <div className="page__content">
        <section className="hero">
          <div className="hero__icon">
            <Bone size={64} className="hero__main-icon" aria-hidden="true" />
          </div>
          <h1 className="hero__title">OrthoGuide</h1>
          <p className="hero__subtitle">
            Orthopedic symptom guidance, clinic schedules, and navigation in one accessible app.
          </p>
          <a className="hero__partner" href="/map">
            <Building2 size={17} aria-hidden="true" />
            Partnered with AIC Health Hub San Pablo City
          </a>
        </section>

        <section className="features">
          <h2 className="features__title">Start here</h2>

          <div className="feature-cards">
            <a href="/chat" className="feature-card">
              <div className="feature-card__icon">
                <MessageCircle size={40} aria-hidden="true" />
              </div>
              <h3 className="feature-card__title">Orthopedic Chatbot</h3>
              <p className="feature-card__description">
                Describe joint pain, muscle strain, swelling, injury, bone discomfort, or back and neck pain.
              </p>
              <span className="feature-card__cta">Start chat</span>
            </a>

            <a href="/map" className="feature-card">
              <div className="feature-card__icon">
                <CalendarDays size={40} aria-hidden="true" />
              </div>
              <h3 className="feature-card__title">Clinic Access</h3>
              <p className="feature-card__description">
                View AIC Health Hub San Pablo details, orthopedic availability, services, and GPS directions.
              </p>
              <span className="feature-card__cta">Open clinic</span>
            </a>

            {!isAdmin && (
              <a href="/appointments" className="feature-card">
                <div className="feature-card__icon">
                  <CalendarCheck size={40} aria-hidden="true" />
                </div>
                <h3 className="feature-card__title">Appointment Booking</h3>
                <p className="feature-card__description">
                  Request an orthopedic consultation, track status, reschedule, and message the clinic.
                </p>
                <span className="feature-card__cta">Book visit</span>
              </a>
            )}

            {isAdmin && (
              <a href="/staff-access" className="feature-card">
                <div className="feature-card__icon">
                  <ClipboardList size={40} aria-hidden="true" />
                </div>
                <h3 className="feature-card__title">AIC Clinic Admin</h3>
                <p className="feature-card__description">
                  Review appointment requests, manage availability, and reply to patient messages.
                </p>
                <span className="feature-card__cta">Open admin</span>
              </a>
            )}
          </div>
        </section>

        <section className="info-section">
          <h2 className="info-section__title">About OrthoGuide</h2>
          <p className="info-section__text">
            OrthoGuide is a Progressive Web App for preliminary orthopedic guidance. It helps users
            describe symptoms in natural language, estimate severity, and connect with one partner
            clinic, AIC Health Hub San Pablo City, for actual healthcare access.
          </p>
          <p className="info-section__disclaimer">
            <strong>Ethical notice:</strong> This app does not diagnose conditions and does not replace
            professional consultation. It provides general guidance only and protects user privacy by
            avoiding unnecessary personal data collection.
          </p>
          <Link to="/privacy">Privacy &amp; Data</Link>
        </section>
      </div>
    </div>
  )
}

export default Home
