const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increase limit for base64 file uploads
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join room for a project
  socket.on('join-project', (projectId) => {
    socket.join(projectId);
    console.log(`User ${socket.id} joined project ${projectId}`);
  });

  // Leave room
  socket.on('leave-project', (projectId) => {
    socket.leave(projectId);
    console.log(`User ${socket.id} left project ${projectId}`);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Make io accessible to routes
app.set('io', io);

// Export for use in controllers
module.exports = { app, server, io };

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/teams', require('./routes/teams'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/ai', require('./routes/ai'));

// Health check
app.get('/api/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({ 
    status: 'OK', 
    message: 'TaskNexus API is running',
    database: dbStatus
  });
});

// MongoDB connection with improved settings
const connectDB = async (retryCount = 0) => {
  try {
    const mongoURI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/tasknexus';
    
    // Check if password placeholder is still in the URI
    if (mongoURI.includes('<db_password>')) {
      console.error('\n❌ MongoDB Connection String Error:');
      console.error('   The MONGODB_URI in your .env file still contains the placeholder <db_password>');
      console.error('   Please replace <db_password> with your actual MongoDB password.');
      console.error('   Example: mongodb+srv://user:YOUR_ACTUAL_PASSWORD@cluster.mongodb.net/tasknexus\n');
      return false;
    }
    
    if (!mongoURI || mongoURI === 'mongodb://localhost:27017/tasknexus') {
      console.warn('⚠️  Warning: Using default MongoDB URI. Please set MONGODB_URI or MONGO_URI in your .env file.');
      console.warn('   This will likely fail unless you have a local MongoDB instance running.');
    } else {
      console.log(`🔄 Attempting to connect to MongoDB (attempt ${retryCount + 1})...`);
    }
    
    // Enhanced connection options for Atlas
    const options = {
      serverSelectionTimeoutMS: 30000, // 30 seconds for SRV queries
      socketTimeoutMS: 45000,
      connectTimeoutMS: 30000,
      maxPoolSize: 10,
      retryWrites: true,
      w: 'majority'
      // Note: We keep buffering enabled so operations can queue while connecting
    };

    // Enable buffering so operations can queue while connecting
    // But set a reasonable timeout to avoid indefinite waiting
    mongoose.set('bufferCommands', true);
    // Set buffer timeout to 30 seconds (default is 10 seconds)
    mongoose.set('bufferTimeoutMS', 30000);

    const conn = await mongoose.connect(mongoURI, options);
    console.log(`✓ MongoDB connected successfully: ${conn.connection.host}`);
    console.log(`✓ Database: ${conn.connection.name}`);
    return true;
  } catch (err) {
    console.error(`✗ MongoDB connection error (attempt ${retryCount + 1}):`, err.message);
    
    if (err.message.includes('whitelist')) {
      console.error('\n⚠️  MongoDB Atlas IP Whitelist Issue:');
      console.error('   Your IP address is not whitelisted in MongoDB Atlas.');
      console.error('   To fix this:');
      console.error('   1. Go to https://cloud.mongodb.com/');
      console.error('   2. Navigate to Network Access');
      console.error('   3. Click "Add IP Address"');
      console.error('   4. Add your current IP or use 0.0.0.0/0 for development (less secure)');
    }
    
    if (err.message.includes('querySrv') || err.message.includes('ETIMEOUT')) {
      console.error('\n⚠️  DNS/SRV Query Timeout - This usually resolves after a few retries.');
      console.error('   If this persists, check your internet connection or DNS settings.');
    }
    
    if (err.message.includes('SSL') || err.message.includes('TLS')) {
      console.error('\n⚠️  SSL/TLS Connection Issue detected.');
    }
    
    if (err.message.includes('authentication failed')) {
      console.error('\n⚠️  Authentication Failed:');
      console.error('   Check your MongoDB username and password in the connection string.');
    }
    
    return false;
  }
};

// Handle MongoDB connection events
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️  MongoDB disconnected. Attempting to reconnect...');
  // Retry connection after 3 seconds with exponential backoff
  const retryDelay = Math.min(3000 * Math.pow(2, Math.floor(Math.random() * 3)), 15000);
  setTimeout(() => {
    connectDB();
  }, retryDelay);
});

mongoose.connection.on('reconnected', () => {
  console.log('✓ MongoDB reconnected successfully');
});

mongoose.connection.on('connecting', () => {
  console.log('🔄 Attempting to connect to MongoDB...');
});

const PORT = process.env.PORT || 5000;

// Attempt MongoDB connection FIRST, then start server
let connectionAttempts = 0;
const maxAttempts = 5; // Reduced attempts for faster feedback

const attemptConnection = async () => {
  connectionAttempts++;
  console.log(`\n🔄 MongoDB Connection Attempt ${connectionAttempts}/${maxAttempts}...`);
  const connected = await connectDB(connectionAttempts);
  
  if (connected) {
    console.log(`✅ MongoDB connection established successfully!`);
    // Start server only after successful connection
    server.listen(PORT, () => {
      console.log(`\n✅ Server running on port ${PORT}`);
      console.log(`✅ MongoDB connected and ready`);
      console.log(`✅ Ready to accept requests!\n`);
    });
  } else if (connectionAttempts < maxAttempts) {
    const delay = Math.min(3000 * connectionAttempts, 15000); // Max 15 seconds between retries
    console.log(`⏳ Retrying MongoDB connection in ${delay/1000} seconds...`);
    setTimeout(attemptConnection, delay);
  } else {
    console.error('\n❌ ❌ ❌ MongoDB connection failed after multiple attempts ❌ ❌ ❌');
    console.error('\n📋 CRITICAL: Cannot connect to MongoDB. Please fix the following:');
    console.error('\n1. IP Whitelist (Most Common Issue):');
    console.error('   → Go to: https://cloud.mongodb.com/');
    console.error('   → Click "Network Access" in left sidebar');
    console.error('   → Click "Add IP Address"');
    console.error('   → Click "Allow Access from Anywhere" (for development) or add your current IP');
    console.error('   → Click "Confirm"');
    console.error('\n2. Check Connection String:');
    console.error('   → Open backend/.env file');
    console.error('   → Verify MONGODB_URI is correct');
    console.error('   → Format: mongodb+srv://username:password@cluster.mongodb.net/database');
    console.error('\n3. Check Internet Connection');
    console.error('\n⚠️  Starting server anyway, but all database operations will fail.');
    console.error('   Fix MongoDB connection and restart the server.\n');
    
    // Start server even if connection failed (for debugging)
    server.listen(PORT, () => {
      console.log(`⚠️  Server running on port ${PORT} (MongoDB NOT connected)`);
      console.log(`⚠️  Database operations will fail until MongoDB is connected.`);
      console.log(`\n📋 To fix MongoDB connection:`);
      console.log(`   1. Add MONGODB_URI to backend/.env file`);
      console.log(`   2. Format: MONGODB_URI=mongodb://localhost:27017/tasknexus`);
      console.log(`   3. Or use MongoDB Atlas: MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/dbname\n`);
    });
  }
};

// Start connection attempt immediately
console.log('🔄 Starting MongoDB connection...');
attemptConnection();

