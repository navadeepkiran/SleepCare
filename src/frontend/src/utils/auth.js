export const login = (token) => {
    localStorage.setItem('token', token);
};

export const logout = () => {
    localStorage.removeItem('token');
};

export const getToken = () => {
    return localStorage.getItem('token');
};

export const isAuthenticated = () => {
    return !!getToken();
};

// In deployed mode (Vercel), VITE_API_URL points to the Render backend.
// In local dev it is empty and the vite proxy handles /api/* routing.
const API_BASE = import.meta.env.VITE_API_URL || '';

/**
 * Wrapper around fetch that automatically:
 * 1. Prepends VITE_API_URL to /api/* paths (for Vercel → Render requests).
 * 2. Attaches the Authorization header when a JWT token is present.
 */
export const authFetch = (url, options = {}) => {
    const token = getToken();
    const headers = {
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    // Prefix relative /api/ paths with the backend base URL (no-op in local dev)
    const fullUrl = url.startsWith('/api/') ? `${API_BASE}${url}` : url;
    return fetch(fullUrl, { ...options, headers });
};
