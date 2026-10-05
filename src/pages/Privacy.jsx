import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PrivacyNotice from '../components/PrivacyNotice'
import './pages.css'

export default function Privacy() {
  return (
    <div className="page privacy-page">
      <div className="page__content">
        <Link to="/"> <ArrowLeft size={16} aria-hidden="true" /> Home</Link>
        <h1>Privacy & Data</h1>
        <PrivacyNotice />
      </div>
    </div>
  )
}
