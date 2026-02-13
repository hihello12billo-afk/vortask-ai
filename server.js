require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const xss = require('xss-clean');
const rateLimit = require('express-rate-limit');
const path = require('path');
const connectDB = require('./src/config/db');

// Initialize App
const app = express();

// 1. Security Headers
app.use(helmet({
    contentSecurityPolicy: false, // Disabled for inline scripts in your simple frontend
}));

// 2. Rate Limiting (Prevent Brute Force)
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api', limiter);

// 3. Data Sanitization
app.use(express.json({ limit: '10kb' })); // Body parser
app.use(xss()); // Prevent XSS attacks in inputs

// 4. CORS
app.use(cors());

// Connect Database
connectDB();

// API Routes
app.use('/api', require('./src/routes/api'));

// Serve Frontend (Your 3 Files)
app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));