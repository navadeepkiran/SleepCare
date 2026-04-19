import { useState } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import Dashboard from './components/Dashboard'
import DrRewards from './pages/DrRewards'
import ResponseListPage from './pages/ResponseListPage'
import QRCodePage from './pages/QRCodePage'
import LandingPage from './pages/LandingPage'
import Login from './pages/Login'
import Register from './pages/Register'
import AdminDashboard from './pages/AdminDashboard'
import DoctorsListPage from './pages/DoctorsListPage'
import FormResponsesPage from './pages/FormResponsesPage'
import PatientResponsesPage from './pages/PatientResponsesPage'
import ProtectedRoute from './components/ProtectedRoute'
import SleepForm from './components/SleepForm'
import PrivacyPolicy from './pages/PrivacyPolicy'
import ProfileCompletion from './pages/ProfileCompletion'
import BookingPage from './pages/BookingPage'
import SleepCoachesPage from './pages/SleepCoachesPage'
import AdminPatientsPage from './pages/AdminPatientsPage'
import ReportByPhonePage from './pages/ReportByPhonePage'
import './App.css'

function DashboardLayout() {
  const [activeItem, setActiveItem] = useState(() => {
    // Determine active item based on current path
    const path = window.location.pathname;
    if (path.includes('/rewards')) return 'rewards';
    if (path.includes('/qrcode')) return 'qrcode';
    if (path.includes('/responses')) return 'response_list';
    return 'dashboard';
  })

  return (
    <div className="app">
      <Sidebar
        activeItem={activeItem}
        setActiveItem={setActiveItem}
      />
      <main className="main-content">
        <Header />
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/rewards" element={<DrRewards />} />
          <Route path="/qrcode" element={<QRCodePage />} />
          <Route path="/responses" element={<ResponseListPage />} />
          <Route path="/patients/:patientId/responses" element={<PatientResponsesPage />} />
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
        <Route path="/profile-completion" element={<ProfileCompletion />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/reports/:phone" element={<ReportByPhonePage />} />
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
        <Route
          path="/admin/sleep-coaches"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <SleepCoachesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/patients"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminPatientsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<LandingPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      </Routes>
    </Router>
  )
}

export default App
