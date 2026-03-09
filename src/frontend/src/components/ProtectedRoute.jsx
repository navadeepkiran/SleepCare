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
            // Redirect to their appropriate dashboard
            return <Navigate to={userRole === 'admin' ? '/admin-dashboard' : '/dashboard'} replace />;
        }
    }

    return children;
};

export default ProtectedRoute;
