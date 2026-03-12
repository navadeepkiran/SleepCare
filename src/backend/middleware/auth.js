import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

const SECRET_KEY = process.env.SECRET_KEY;

/**
 * Middleware: verifies a JWT token present in the Authorization header.
 * Attaches decoded payload to req.user on success.
 */
export function requireAuth(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    if (!SECRET_KEY) {
        return res.status(500).json({ success: false, message: 'Server misconfiguration' });
    }

    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
}

/**
 * Middleware: allows only admin users.
 * Must be used after requireAuth.
 */
export function requireAdmin(req, res, next) {
    if (!req.user || req.user.userType !== 'admin') {
        return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    next();
}
