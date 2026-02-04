import { useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import DrRewards from './pages/DrRewards'
import Login from './pages/Login'
import ProtectedRoute from './components/ProtectedRoute'
import SleepForm from './components/SleepForm'
import './App.css'

function DashboardLayout() {
  const [activeItem, setActiveItem] = useState('rewards')
  const [darkMode, setDarkMode] = useState(false)

  // Render the appropriate content based on the active sidebar item
  const renderContent = () => {
    switch (activeItem) {
      case 'rewards':
        return <DrRewards />
      case 'dashboard':
      default:
        return <Dashboard />
    }
  }

  return (
    <div className={`app ${darkMode ? 'dark' : ''}`}>
      <Sidebar
        activeItem={activeItem}
        setActiveItem={setActiveItem}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
      />
      <main className="main-content">
        {renderContent()}
      </main>
    </div>
  )
}

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/form" element={<SleepForm />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  )
}

export default App
