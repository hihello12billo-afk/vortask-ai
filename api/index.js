require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');

const app = express();

// Cache the database connection for performance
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

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '10kb' }));
app.use(cors());

// Connect DB on every request
app.use(async (req, res, next) => {
    await connectDB();
    next();
});

// Import Routes (Note the path ./src/routes/api)
app.use('/api', require('./src/routes/api'));

app.get('/', (req, res) => {
    res.send('Vortask API Running');
});

module.exports = app;