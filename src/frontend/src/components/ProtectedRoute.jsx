import { Navigate } from 'react-router-dom';
import { isAuthenticated, getRole } from '../utils/roleAuth';

const ProfilePendingScreen = () => (
    <div style={{
        display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
        height: '100vh', width: '100vw', background: '#050506', color: '#F0F0F0',
        fontFamily: "'Inter', system-ui, sans-serif", textAlign: 'center', padding: '2rem'
    }}>
        <div style={{ fontSize: '60px', marginBottom: '20px' }}>🕐</div>
        <h2 style={{ color: 'rgba(0, 230, 255, 0.9)', fontSize: '1.5rem', marginBottom: '1rem', fontWeight: 700 }}>
            Profile Under Review
        </h2>
        <p style={{ color: '#8A8F98', fontSize: '0.95rem', maxWidth: '440px', lineHeight: 1.6, marginBottom: '2rem' }}>
            Your clinic profile is currently being reviewed by the admin. You will receive full access once it's approved.
        </p>
        <button
            onClick={() => { localStorage.clear(); window.location.href = '/login'; }}
            style={{
                padding: '0.75rem 1.5rem', background: 'rgba(239,68,68,0.15)',
                color: '#f87171', border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem',
                fontFamily: "'Inter', system-ui, sans-serif"
            }}
        >
            Logout
        </button>
    </div>
);

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
    if (!isAuthenticated()) {
        return <Navigate to="/login" replace />;
    }

    // If allowedRoles is specified, check if user has the right role
    if (allowedRoles.length > 0) {
        const userRole = getRole();
        if (!allowedRoles.includes(userRole)) {
            return <Navigate to={userRole === 'admin' ? '/admin/dashboard' : '/doctor/dashboard'} replace />;
        }
    }

    // For doctor routes, check status-based access
    if (getRole() === 'doctor') {
        const doctorStatus = localStorage.getItem('doctorStatus');

        // Redirect to profile completion if still at approved_initial
        if (doctorStatus === 'approved_initial') {
            return <Navigate to="/profile-completion" replace />;
        }

        // Show blocking screen if profile is under final review
        if (doctorStatus === 'pending_final_approval') {
            return <ProfilePendingScreen />;
        }
    }

    return children;
};

export default ProtectedRoute;
