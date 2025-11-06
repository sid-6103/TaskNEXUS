const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { OAuth2Client } = require('google-auth-library');

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Mongoose will handle connection automatically - operations will queue if not connected
    // Check if user exists (this will wait for connection if needed)
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'member'
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    if (error.name === 'MongoServerError' && error.code === 11000) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }
    res.status(500).json({ message: error.message || 'Registration failed. Please try again.' });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Ensure MongoDB is connected before proceeding
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      // Wait up to 15 seconds for connection
      let waitCount = 0;
      const maxWait = 30; // 30 * 500ms = 15 seconds
      
      while (mongoose.connection.readyState !== 1 && waitCount < maxWait) {
        await new Promise(resolve => setTimeout(resolve, 500));
        waitCount++;
      }
      
      if (mongoose.connection.readyState !== 1) {
        console.error('MongoDB not connected for regular login. State:', mongoose.connection.readyState);
        return res.status(503).json({ 
          message: 'Database connection not available. Please ensure MongoDB is connected and try again.' 
        });
      }
    }
    
    // Check if user exists
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = generateToken(user._id);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: error.message || 'Login failed. Please try again.' });
  }
};

// @desc    Admin login (separate endpoint for admin panel)
// @route   POST /api/auth/admin/login
// @access  Public
exports.adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Mongoose will buffer operations if not connected, but let's wait a bit for connection
    const mongoose = require('mongoose');
    // Wait up to 10 seconds for connection if not ready
    if (mongoose.connection.readyState !== 1) {
      let waitCount = 0;
      const maxWait = 20; // 20 * 500ms = 10 seconds
      
      while (mongoose.connection.readyState !== 1 && waitCount < maxWait) {
        await new Promise(resolve => setTimeout(resolve, 500));
        waitCount++;
        
        // If connecting (state 2), continue waiting
        if (mongoose.connection.readyState === 2) {
          continue;
        }
      }
      
      // If still not connected after waiting, return error
      if (mongoose.connection.readyState !== 1) {
        console.error('MongoDB connection not ready after waiting. State:', mongoose.connection.readyState);
        return res.status(503).json({ 
          message: 'Database connection not available. Please wait a moment and try again.' 
        });
      }
    }

    // Only allow admin@tasknexus.com to access admin panel
    const ADMIN_EMAIL = 'admin@tasknexus.com';
    if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      console.error(`Admin login failed: Access denied for ${email}. Only ${ADMIN_EMAIL} can access admin panel.`);
      return res.status(403).json({ 
        message: 'Access denied. Only the default admin account can access the admin panel.' 
      });
    }

    // Check if user exists
    const user = await User.findOne({ email: ADMIN_EMAIL }).select('+password');
    if (!user) {
      console.error(`Admin login failed: User ${ADMIN_EMAIL} not found`);
      return res.status(401).json({ message: 'Invalid credentials. Admin user not found.' });
    }

    console.log(`Admin login attempt for ${ADMIN_EMAIL}, user found: ${user.name}, role: ${user.role}`);

    // Verify admin role (required for admin panel access)
    if (user.role !== 'admin') {
      console.error(`Admin login failed: User ${ADMIN_EMAIL} does not have admin role (has: ${user.role})`);
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    // Check if user is active
    if (user.isActive === false) {
      console.error(`Admin login failed: User ${email} account is suspended`);
      return res.status(403).json({ message: 'Account is suspended. Please contact system administrator.' });
    }

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      console.error(`Admin login failed: Invalid password for ${email}`);
      return res.status(401).json({ message: 'Invalid credentials. Incorrect password.' });
    }

    console.log(`Admin login successful for ${email}`);

    const token = generateToken(user._id);

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ message: error.message || 'Login failed. Please try again.' });
  }
};

// @desc    Google OAuth
// @route   POST /api/auth/google
// @access  Public
exports.googleAuth = async (req, res) => {
  try {
    const { token } = req.body;

    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const { name, email, picture, sub } = ticket.getPayload();

    let user = await User.findOne({ email });

    if (user) {
      // Update Google ID if not set
      if (!user.googleId) {
        user.googleId = sub;
        await user.save();
      }
    } else {
      // Create new user
      user = await User.create({
        name,
        email,
        googleId: sub,
        avatar: picture,
        password: Math.random().toString(36).slice(-8) // Random password for Google users
      });
    }

    const jwtToken = generateToken(user._id);

    res.json({
      success: true,
      token: jwtToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar || picture
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

