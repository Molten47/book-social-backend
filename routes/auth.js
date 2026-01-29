const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// --- HELPER FUNCTIONS ---

const generateAccessToken = (userId, username) => {
  return jwt.sign(
    { userId, username },
    process.env.ACCESS_TOKEN_SECRET, 
    { expiresIn: '15m' } 
  );
};

const generateRefreshToken = (userId, username) => {
  return jwt.sign(
    { userId, username },
    process.env.REFRESH_TOKEN_SECRET, 
    { expiresIn: '7d' }
  );
};

const cookieOptions = {
  httpOnly: true,      
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',  
  maxAge: 7 * 24 * 60 * 60 * 1000 
};

// Middleware to verify access token
const verifyAccessToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'No token provided'
    });
  }

  const token = authHeader.split(' ')[1];

  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    req.userId = decoded.userId;
    req.username = decoded.username;
    next();
  });
};

// --- ROUTES ---

// @route   POST /api/auth/signup
// @desc    Register new user
// @access  Public
router.post('/signup', async (req, res) => {
  try {
    const { username, email, password, name } = req.body;

    // Validation
    if (!username || !email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Username, email and password are required' 
      });
    }

    // Check if user exists
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }]
    });

    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'User already exists with this email or username' 
      });
    }

    // Create new user with profile data
    const user = new User({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      password,
      name: name || username, // Use provided name or default to username
      avatar: username.substring(0, 2).toUpperCase()
    });

    await user.save();

    // Generate tokens
    const accessToken = generateAccessToken(user._id, user.username);
    const refreshToken = generateRefreshToken(user._id, user.username);

    // Send refresh token in cookie
    res.cookie('refreshToken', refreshToken, cookieOptions);

    // Send response
    res.status(201).json({
      success: true,
      accessToken,
      user: user.toPublicJSON()
    });

  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during signup' 
    });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email/username and password are required' 
      });
    }

    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier.toLowerCase() }
      ]
    });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user._id, user.username);
    const refreshToken = generateRefreshToken(user._id, user.username);

    // Send refresh token in cookie
    res.cookie('refreshToken', refreshToken, cookieOptions);

    res.json({
      success: true,
      accessToken,
      user: user.toPublicJSON()
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error during login' 
    });
  }
});

// @route   GET /api/auth/verify
// @desc    Verify access token and get user data
// @access  Private
router.get('/verify', verifyAccessToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      user: user.toPublicJSON()
    });

  } catch (error) {
    console.error('Token verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during verification'
    });
  }
});

// @route   POST /api/auth/refresh-token  
// @desc    Refresh access token using refresh token
// @access  Public
router.post('/refresh-token', async (req, res) => {
  try {
    const cookies = req.cookies;
    
    if (!cookies?.refreshToken) {
      return res.status(401).json({ 
        success: false,
        message: 'No refresh token provided' 
      });
    }

    const refreshToken = cookies.refreshToken;

    jwt.verify(
      refreshToken, 
      process.env.REFRESH_TOKEN_SECRET, 
      async (err, decoded) => {
        if (err) {
          return res.status(403).json({ 
            success: false,
            message: 'Invalid refresh token' 
          });
        }

        const user = await User.findById(decoded.userId);
        
        if (!user) {
          return res.status(401).json({ 
            success: false,
            message: 'User not found' 
          });
        }

        const accessToken = generateAccessToken(user._id, user.username);

        res.json({ 
          success: true,
          accessToken, 
          user: user.toPublicJSON() 
        });
      }
    );

  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error' 
    });
  }
});
// ... (previous code)

// @route   GET /api/auth/profile
// @desc    Get current user's profile details
// @access  Private
router.get('/profile', verifyAccessToken, async (req, res) => {
  try {
    // req.userId comes from the verifyAccessToken middleware
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    res.json({
      success: true,
      user: user.toPublicJSON()
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error fetching profile' 
    });
  }
});

// @route   PATCH /api/auth/profile
// @desc    Update current user's profile info
// @access  Private
router.patch('/profile', verifyAccessToken, async (req, res) => {
  try {
    // ADD location and website here! ✅
    const { name, bio, avatar, location, website } = req.body;
    
    console.log('Request body:', req.body); // Debug log
    
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    // Update all fields (use !== undefined to allow empty strings)
    if (name !== undefined) user.name = name;
    if (bio !== undefined) user.bio = bio;
    if (avatar !== undefined) user.avatar = avatar;
    if (location !== undefined) user.location = location; // ✅ Add this
    if (website !== undefined) user.website = website;     // ✅ Add this

    await user.save();

    console.log('Updated user:', user.toPublicJSON()); // Debug log

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: user.toPublicJSON()
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error updating profile' 
    });
  }
});


// @route   POST /api/auth/logout
// @desc    Logout user / Clear cookie
// @access  Public
router.post('/logout', (req, res) => {
  const cookies = req.cookies;
  
  if (!cookies?.refreshToken) {
    return res.sendStatus(204);
  }

  res.clearCookie('refreshToken', { 
    httpOnly: true, 
    sameSite: 'strict', 
    secure: process.env.NODE_ENV === 'production' 
  });
  
  res.json({ 
    success: true,
    message: 'Logged out successfully' 
  });
});

module.exports = router;