import { useLocation, Link } from 'react-router-dom'
import { Bone, CalendarCheck, ClipboardList, Home, MessageCircle, MapPin } from 'lucide-react'
import { useAdminSessionStatus } from '../hooks/useCustomHooks'
import './BottomNavigation.css'

/**
 * Mobile-first bottom navigation component
 * Displays three navigation buttons: Home, Chat, and Map
 * Uses lucide-react icons for consistent, lightweight icons
 */
function BottomNavigation() {
  const location = useLocation()
  const isAdmin = useAdminSessionStatus()

  const navItems = [
    {
      id: 'home',
      label: 'Home',
      path: '/',
      icon: Home,
      ariaLabel: 'Go to home page'
    },
    {
      id: 'chat',
      label: 'Chat',
      path: '/chat',
      icon: MessageCircle,
      ariaLabel: 'Open chatbot'
    },
    isAdmin
      ? {
          id: 'admin',
          label: 'Admin',
          path: '/clinic-admin',
          icon: ClipboardList,
          ariaLabel: 'Open clinic administration',
        }
      : {
          id: 'appointments',
          label: 'Book',
          path: '/appointments',
          icon: CalendarCheck,
          ariaLabel: 'Open appointment booking',
        },
    {
      id: 'map',
      label: 'Clinic',
      path: '/map',
      icon: MapPin,
      ariaLabel: 'Open partner orthopedic clinic'
    }
  ]

  return (
    <nav className="bottom-nav" role="navigation" aria-label="Main navigation">
      <Link className="bottom-nav__brand" to="/" aria-label="Open OrthoGuide home">
        <span className="bottom-nav__brand-icon"><Bone size={24} /></span>
        <span>
          <strong>OrthoGuide</strong>
          <small>AIC San Pablo partner</small>
        </span>
      </Link>
      <div className="bottom-nav__container">
        {navItems.map(({ id, label, path, icon: Icon, ariaLabel }) => {
          const isActive = location.pathname === path
          return (
            <Link
              key={id}
              to={path}
              className={`bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`}
              aria-label={ariaLabel}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className="bottom-nav__icon-wrapper">
                <Icon
                  size={24}
                  className="bottom-nav__icon"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </div>
              <span className="bottom-nav__label">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export default BottomNavigation
