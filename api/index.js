require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const xss = require('xss-clean'); // Note: xss-clean might cause issues in strict serverless, if it fails, remove it.

const app = express();

// 1. Database Connection (Optimized for Serverless)
// In serverless, we must cache the connection so it doesn't open/close 1000 times.
let cachedDb = null;

const connectDB = async () => {
    if (cachedDb) return cachedDb;
    
    try {
        const db = await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 5000 
        });
        cachedDb = db;
        console.log("MongoDB Connected (Serverless)");
        return db;
    } catch (err) {
        console.error("DB Error:", err);
        throw err;
    }
};

// 2. Middleware
app.use(helmet({ contentSecurityPolicy: false })); // Allow inline scripts
app.use(express.json({ limit: '10kb' }));
app.use(cors());

// 3. Connect DB on every request
app.use(async (req, res, next) => {
    await connectDB();
    next();
});

// 4. Routes
// Note the path: we point to ./src/routes/api because we moved src folder!
app.use('/api', require('./src/routes/api'));

// 5. Root Handler (Optional Check)
app.get('/api', (req, res) => {
    res.send('Vortask API is Running on Vercel Serverless');
});

// Export the app (DO NOT use app.listen)
module.exports = app;