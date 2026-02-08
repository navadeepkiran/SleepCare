import { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import DrRewards from './pages/DrRewards'
import ResponseFeed from './components/ResponseFeed'
import ResponseListPage from './pages/ResponseListPage'
import QRCodePage from './pages/QRCodePage'
import Login from './pages/Login'
import Register from './pages/Register'
import AdminDashboard from './pages/AdminDashboard'
import ProtectedRoute from './components/ProtectedRoute'
import SleepForm from './components/SleepForm'
import './App.css'

function DashboardLayout() {
  const [activeItem, setActiveItem] = useState(() => {
    return localStorage.getItem('activeItem') || 'dashboard'
  })
  const [darkMode, setDarkMode] = useState(false)

  // Save activeItem to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('activeItem', activeItem)
  }, [activeItem])

  // Render the appropriate content based on the active sidebar item
  const renderContent = () => {
    switch (activeItem) {
      case 'rewards':
        return <DrRewards />
      case 'qrcode':
        return <QRCodePage />
      case 'dashboard':
        return <Dashboard />
      case 'response_list':
        return <ResponseListPage onClose={() => setActiveItem('rewards')} />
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
        <Route path="/register" element={<Register />} />
        <Route path="/form" element={<SleepForm />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRoles={['doctor']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  )
}

export default App
