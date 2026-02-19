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
import DoctorsListPage from './pages/DoctorsListPage'
import FormResponsesPage from './pages/FormResponsesPage'
import PatientResponsesPage from './pages/PatientResponsesPage'
import ProtectedRoute from './components/ProtectedRoute'
import SleepForm from './components/SleepForm'
import './App.css'

function DashboardLayout() {
  const [activeItem, setActiveItem] = useState(() => {
    // Use sessionStorage so each tab has independent state
    const stored = sessionStorage.getItem('activeItem');
    if (stored) return stored;
    
    // Fallback: Determine active item based on current path
    const path = window.location.pathname;
    if (path.includes('/rewards')) return 'rewards';
    if (path.includes('/qrcode')) return 'qrcode';
    if (path.includes('/responses')) return 'response_list';
    return 'dashboard';
  })
  const [darkMode, setDarkMode] = useState(false)

  // Save activeItem to sessionStorage whenever it changes
  useEffect(() => {
    sessionStorage.setItem('activeItem', activeItem);
  }, [activeItem]);

  return (
    <div className={`app ${darkMode ? 'dark' : ''}`}>
      <Sidebar
        activeItem={activeItem}
        setActiveItem={setActiveItem}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
      />
      <main className="main-content">
        <Routes>
          <Route path="/dashboard" element={<Dashboard darkMode={darkMode} />} />
          <Route path="/rewards" element={<DrRewards darkMode={darkMode} />} />
          <Route path="/qrcode" element={<QRCodePage darkMode={darkMode} />} />
          <Route path="/responses" element={<ResponseListPage darkMode={darkMode} />} />
          <Route path="/patients/:patientId/responses" element={<PatientResponsesPage darkMode={darkMode} />} />
        </Routes>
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
          path="/doctor/*"
          element={
            <ProtectedRoute allowedRoles={['doctor']}>
              <DashboardLayout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/doctors"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <DoctorsListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/responses"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <FormResponsesPage />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  )
}

export default App
