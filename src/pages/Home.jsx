import { MessageCircle, MapPin, Heart } from 'lucide-react'
import './pages.css'

/**
 * Home/Landing page component
 * Displays the welcome screen with introduction to MediGuide
 * and quick action links to Chat and Facility Locator
 */
function Home() {
  return (
    <div className="page page--home">
      <div className="page__content">
        {/* Hero Section */}
        <section className="hero">
          <div className="hero__icon">
            <Heart size={64} className="hero__main-icon" />
          </div>
          <h1 className="hero__title">MediGuide</h1>
          <p className="hero__subtitle">
            Your AI-powered health companion for symptom guidance and nearby medical facility discovery
          </p>
        </section>

        {/* Feature Cards */}
        <section className="features">
          <h2 className="features__title">How can we help?</h2>
          
          <div className="feature-cards">
            {/* Chat Feature Card */}
            <a href="/chat" className="feature-card">
              <div className="feature-card__icon">
                <MessageCircle size={40} />
              </div>
              <h3 className="feature-card__title">Symptom Checker</h3>
              <p className="feature-card__description">
                Chat with our AI to understand your symptoms and get guidance
              </p>
              <span className="feature-card__cta">Start Chat →</span>
            </a>

            {/* Map Feature Card */}
            <a href="/map" className="feature-card">
              <div className="feature-card__icon">
                <MapPin size={40} />
              </div>
              <h3 className="feature-card__title">Find Facilities</h3>
              <p className="feature-card__description">
                Locate nearby hospitals, clinics, and medical centers on the map
              </p>
              <span className="feature-card__cta">View Map →</span>
            </a>
          </div>
        </section>

        {/* Info Section */}
        <section className="info-section">
          <h2 className="info-section__title">About MediGuide</h2>
          <p className="info-section__text">
            MediGuide is your trusted health companion designed to help you understand your symptoms 
            and find medical facilities nearby. Our AI-powered chatbot provides intelligent guidance, 
            while our facility locator helps you quickly find the care you need.
          </p>
          <p className="info-section__disclaimer">
            <strong>Disclaimer:</strong> MediGuide provides general health information and is not a substitute 
            for professional medical advice. Always consult a qualified healthcare provider for medical diagnosis and treatment.
          </p>
        </section>
      </div>
    </div>
  )
}

export default Home
