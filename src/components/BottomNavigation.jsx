import { useEffect, useRef } from 'react'
import { useLocation, Link } from 'react-router-dom'
import {
  Archive,
  Bone,
  CalendarCheck,
  CalendarDays,
  Home,
  MessageCircle,
  MapPin,
  BarChart3,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react'
import { useAdminSession } from '../hooks/useCustomHooks'
import { getAdminWorkspacePath, getAllowedAdminSections } from '../services/adminAccess'
import './BottomNavigation.css'

const ADMIN_SECTION_ICONS = {
  calendar: CalendarDays,
  requests: Stethoscope,
  appointments: CalendarCheck,
  patients: Users,
  doctors: Stethoscope,
  staff: ShieldCheck,
  insights: BarChart3,
  archive: Archive,
}

/**
 * Mobile-first navigation that becomes a role-aware clinic sidebar on desktop.
 */
function BottomNavigation() {
  const location = useLocation()
  const adminSession = useAdminSession()
  const isAdmin = Boolean(adminSession)
  const activeAdminSection = new URLSearchParams(location.search).get('section') || 'calendar'
  const activeLinkRef = useRef(null)

  useEffect(() => {
    const revealActiveLink = () => activeLinkRef.current?.scrollIntoView({
      block: 'nearest', inline: 'nearest', behavior: 'instant',
    })
    revealActiveLink()
    window.addEventListener('resize', revealActiveLink)
    return () => window.removeEventListener('resize', revealActiveLink)
  }, [location.pathname, activeAdminSection, isAdmin])

  const patientNavItems = [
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
    {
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

  const adminNavItems = getAllowedAdminSections(adminSession).map((section) => ({
    ...section,
    path: `${getAdminWorkspacePath(adminSession)}?section=${section.id}`,
    icon: ADMIN_SECTION_ICONS[section.id],
    ariaLabel: `Open clinic ${section.label.toLowerCase()}`,
  }))
  const navItems = isAdmin ? adminNavItems : patientNavItems
  const brandPath = isAdmin ? adminNavItems[0]?.path || getAdminWorkspacePath(adminSession) : '/'

  return (
    <nav className={`bottom-nav${isAdmin ? ' bottom-nav--admin' : ''}`} role="navigation" aria-label={isAdmin ? 'Clinic workspace navigation' : 'Main navigation'}>
      <Link className="bottom-nav__brand" to={brandPath} aria-label={isAdmin ? 'Open clinic workspace' : 'Open OrthoGuide home'}>
        <span className="bottom-nav__brand-icon"><Bone size={24} aria-hidden="true" /></span>
        <span>
          <strong>OrthoGuide</strong>
          <small>AIC San Pablo partner</small>
        </span>
      </Link>
      <div className={`bottom-nav__container${isAdmin ? ' bottom-nav__container--admin' : ''}`}>
        {navItems.map(({ id, label, path, icon: Icon, ariaLabel }) => {
          const isActive = isAdmin
            ? location.pathname === getAdminWorkspacePath(adminSession) && activeAdminSection === id
            : location.pathname === path
          return (
            <Link
              key={id}
              to={path}
              className={`bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`}
              aria-label={ariaLabel}
              aria-current={isActive ? 'page' : undefined}
              ref={isActive ? activeLinkRef : undefined}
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
