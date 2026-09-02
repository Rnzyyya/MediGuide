import { useEffect } from 'react'
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Outlet,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import BottomNavigation from './components/BottomNavigation'
import { useAdminSession, useOnlineStatus } from './hooks/useCustomHooks'
import Home from './pages/Home'
import Chat from './pages/Chat'
import Map from './pages/Map'
import Appointments from './pages/Appointments'
import ClinicAdmin from './pages/ClinicAdmin'
import config from './config'
import { getAdminWorkspacePath } from './services/adminAccess'
import './App.css'

/**
 * Layout component that wraps all pages with the bottom navigation
 */
function Layout() {
  const isOnline = useOnlineStatus()

  useEffect(() => {
    const warmBackend = () => {
      fetch(`${config.API_URL}/api/health`, {
        signal: AbortSignal.timeout(65000),
      }).catch(() => {})
    }

    warmBackend()
    const keepWarmInterval = window.setInterval(warmBackend, 10 * 60 * 1000)
    return () => window.clearInterval(keepWarmInterval)
  }, [])

  return (
    <div className="app-layout">
      {!isOnline && (
        <div className="offline-banner" role="status" aria-live="polite">
          <WifiOff size={16} aria-hidden="true" />
          <span>You are offline. Saved pages remain available.</span>
        </div>
      )}
      <main className="app-main">
        <Outlet />
      </main>
      <BottomNavigation />
    </div>
  )
}

function RecoveryRedirect() {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const params = new URLSearchParams(location.hash.replace(/^#/, ''))
    if (['recovery', 'invite', 'signup'].includes(params.get('type')) && location.pathname !== '/staff-access') {
      navigate({
        pathname: '/staff-access',
        hash: location.hash,
      }, { replace: true })
    }
  }, [location.hash, location.pathname, navigate])

  return null
}

function PatientOnlyRoute() {
  const adminSession = useAdminSession()

  return adminSession ? <Navigate to={getAdminWorkspacePath(adminSession)} replace /> : <Outlet />
}

/**
 * Root App component with React Router setup
 * Routes:
 * - / (Home/Landing)
 * - /chat (Chatbot)
 * - /appointments (Appointment booking)
 * - /map (Facility Locator)
 * - /clinic-admin (Clinic staff panel)
 */
function App() {
  return (
    <Router>
      <RecoveryRedirect />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/chat" element={<Chat />} />
          <Route element={<PatientOnlyRoute />}>
            <Route path="/appointments" element={<Appointments />} />
          </Route>
          <Route path="/map" element={<Map />} />
          <Route path="/clinic-admin" element={<Navigate to="/staff-access" replace />} />
          <Route path="/staff-access" element={<ClinicAdmin portalMode="staff" />} />
          <Route path="/super-admin" element={<ClinicAdmin portalMode="super_admin" />} />
        </Route>
      </Routes>
    </Router>
  )
}

export default App
