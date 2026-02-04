import { useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import Login from './pages/Login'
import ProtectedRoute from './components/ProtectedRoute'
import SleepForm from './components/SleepForm'
import './App.css'

function DashboardLayout() {
  const [activeItem, setActiveItem] = useState('rewards')
  const [darkMode, setDarkMode] = useState(false)

  // You might want to persist darkMode or lift state up if needed elsewhere
  // But for now, keeping it here as it was in App.js for the main view

  return (
    <div className={`app ${darkMode ? 'dark' : ''}`}>
      <Sidebar
        activeItem={activeItem}
        setActiveItem={setActiveItem}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
      />
      <main className="main-content">
        <Dashboard />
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
