import { BrowserRouter as Router, Routes, Route, Outlet } from 'react-router-dom'
import BottomNavigation from './components/BottomNavigation'
import Home from './pages/Home'
import Chat from './pages/Chat'
import Map from './pages/Map'
import './App.css'

/**
 * Layout component that wraps all pages with the bottom navigation
 */
function Layout() {
  return (
    <div className="app-layout">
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
 * - /map (Facility Locator)
 */
function App() {
  return (
    <Router>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/map" element={<Map />} />
        </Route>
      </Routes>
    </Router>
  )
}

export default App
