import express from 'express';
import jwt from 'jsonwebtoken';

const router = express.Router();
const SECRET_KEY = process.env.SECRET_KEY || "my_secret_key"; // In production, use environment variable

// Hardcoded credentials for MVP (no database integration yet)
const ALLOWED_ADMINS = [
    { 
        id: "admin1",
        username: "admin", 
        password: "admin123",
        email: "admin@sleepalfa.com",
        role: "admin"
    }
];

const ALLOWED_DOCTORS = [
    { 
        id: "doc1",
        username: "doctor1", 
        password: "doctor1pass",
        firstName: "Martin",
        lastName: "Deo",
        email: "martin.deo@hospital.com",
        specialty: "Sleep Medicine",
        hospitalLocation: "City Hospital",
        role: "doctor"
    },
    { 
        id: "doc2",
        username: "doctor2", 
        password: "doctor2pass",
        firstName: "Sarah",
        lastName: "Johnson",
        email: "sarah.johnson@hospital.com",
        specialty: "Pulmonology",
        hospitalLocation: "Metro Clinic",
        role: "doctor"
    }
];

/**
 * Login endpoint supporting both Admin and Doctor roles
 * POST /api/auth/login
 * Body: { username, password, role }
 */
router.post('/login', (req, res) => {
    const { username, password, role } = req.body;

    if (!username || !password || !role) {
        return res.status(400).json({ 
            success: false, 
            message: "Username, password, and role are required" 
        });
    }

    let user = null;
    let userList = [];

    // Select user list based on role
    if (role === 'admin') {
        userList = ALLOWED_ADMINS;
    } else if (role === 'doctor') {
        userList = ALLOWED_DOCTORS;
    } else {
        return res.status(400).json({ 
            success: false, 
            message: "Invalid role. Must be 'admin' or 'doctor'" 
        });
    }

    // Find user
    user = userList.find(
        (u) => u.username === username && u.password === password
    );

    if (user) {
        // Create token with user info and role
        const token = jwt.sign(
            { 
                id: user.id,
                username: user.username,
                role: user.role,
                email: user.email
            }, 
            SECRET_KEY, 
            { expiresIn: '8h' }
        );
        
        // Return user data (excluding password)
        const { password: _, ...userWithoutPassword } = user;
        
        return res.json({ 
            success: true, 
            token,
            user: userWithoutPassword,
            role: user.role
        });
    } else {
        return res.status(401).json({ 
            success: false, 
            message: "Invalid credentials" 
        });
    }
});

/**
 * Verify token and return user info
 * GET /api/auth/verify
 */
router.get('/verify', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ 
            success: false, 
            message: "No token provided" 
        });
    }
    
    try {
        const decoded = jwt.verify(token, SECRET_KEY);
        return res.json({ 
            success: true, 
            user: decoded 
        });
    } catch (error) {
        return res.status(401).json({ 
            success: false, 
            message: "Invalid token" 
        });
    }
});

export default router;
