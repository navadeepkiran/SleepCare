import { Navigate } from 'react-router-dom';
import { isAuthenticated, getRole } from '../utils/roleAuth';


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

    }

    return children;
};

export default ProtectedRoute;
