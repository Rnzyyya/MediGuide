import { BrowserRouter as Router, Routes, Route, Outlet } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import BottomNavigation from './components/BottomNavigation'
import { useOnlineStatus } from './hooks/useCustomHooks'
import Home from './pages/Home'
import Chat from './pages/Chat'
import Map from './pages/Map'
import Appointments from './pages/Appointments'
import ClinicAdmin from './pages/ClinicAdmin'
import './App.css'

/**
 * Layout component that wraps all pages with the bottom navigation
 */
function Layout() {
  const isOnline = useOnlineStatus()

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
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/map" element={<Map />} />
          <Route path="/clinic-admin" element={<ClinicAdmin />} />
        </Route>
      </Routes>
    </Router>
  )
}

export default App
