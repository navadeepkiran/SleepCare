import express from 'express';
import jwt from 'jsonwebtoken';

const router = express.Router();
const SECRET_KEY = "my_secret_key"; // In production, use environment variable

// Hardcoded for MVP
const ALLOWED_DOCTORS = [
    { username: "doctor1", password: "doctor1pass" }
];

// Handle preflight requests
router.options('/login', (req, res) => {
    res.sendStatus(200);
});

router.post('/login', (req, res) => {
    const { username, password } = req.body;

    const user = ALLOWED_DOCTORS.find(
        (u) => u.username === username && u.password === password
    );

    if (user) {
        const token = jwt.sign({ username: user.username }, SECRET_KEY, { expiresIn: '1h' });
        return res.json({ success: true, token });
    } else {
        return res.status(401).json({ success: false, message: "Invalid credentials" });
    }
});

export default router;
