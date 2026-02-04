import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import qrRoutes from './routes/qr.js';
import adminRoutes from './routes/admin.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

app.use(cors());
app.use(bodyParser.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/admin', adminRoutes);

app.get('/', (req, res) => {
    res.send('Doctor Portal API is running');
});

app.listen(PORT, () => {
    console.log(`✅ Server is running on http://localhost:${PORT}`);
    console.log('📍 Available routes:');
    console.log('   - POST /api/auth/login');
    console.log('   - GET  /api/auth/verify');
    console.log('   - POST /api/qr/request (Doctor requests QR)');
    console.log('   - POST /api/qr/generate (Generate after approval)');
    console.log('   - GET  /api/qr/status/:doctorId');
    console.log('   - GET  /api/qr/:doctorId');
    console.log('   - GET  /api/admin/pending-requests');
    console.log('   - POST /api/admin/approve-request');
    console.log('   - POST /api/admin/reject-request');
});
