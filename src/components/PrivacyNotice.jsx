import { useState } from 'react'
import { Mail, Phone } from 'lucide-react'
import { PRIVACY_CONTENT } from '../services/privacyContent'
import { PRIVACY_NOTICE_VERSION } from '../services/chatPrivacy'
import { PARTNER_CLINIC } from '../services/facilityService'
import './PrivacyNotice.css'

export default function PrivacyNotice({ initialLanguage = 'english', inDialog = false }) {
  const [language, setLanguage] = useState(initialLanguage === 'filipino' ? 'filipino' : 'english')
  const content = PRIVACY_CONTENT[language]
  const Heading = inDialog ? 'h3' : 'h2'
  return (
    <article className="privacy-details" lang={language === 'filipino' ? 'fil' : 'en'}>
      <div className="privacy-details__language">
        <span>Notice {PRIVACY_NOTICE_VERSION}</span>
        <label>Language
          <select aria-label="Privacy notice language" value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="english">English</option>
            <option value="filipino">Filipino</option>
          </select>
        </label>
      </div>
      <p>{content.intro}</p>
      {content.sections.map((section) => (
        <section key={section.id}>
          <Heading>{section.title}</Heading>
          <p>{section.text}</p>
        </section>
      ))}
      <section>
        <Heading>{content.contact}</Heading>
        <a href={`tel:${PARTNER_CLINIC.phone}`}><Phone size={16} aria-hidden="true" /> {PARTNER_CLINIC.phoneDisplay}</a>
        <a href={`mailto:${PARTNER_CLINIC.email}`}><Mail size={16} aria-hidden="true" /> {PARTNER_CLINIC.email}</a>
        <p><a href="https://privacy.gov.ph/data-subject-rights/" target="_blank" rel="noopener noreferrer">National Privacy Commission: Data Subject Rights</a></p>
        <p className="privacy-details__review">{content.review}</p>
      </section>
    </article>
  )
}
