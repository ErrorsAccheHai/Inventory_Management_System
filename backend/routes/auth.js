// ============================================
// AUTHENTICATION ROUTES
// Handles login for both admins and users with password validation
// ============================================
const express = require('express');
const jwt = require('jsonwebtoken');
const { Admin } = require('../models');
const { comparePassword, hashPassword } = require('../utils/passwordUtils');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

const MAIN_ADMIN_USERNAMES = new Set([
  'admin',
  'main_admin',
]);

const DEPARTMENT_ADMIN_USERNAMES = new Set([
  'hardware_admin',
  'software_admin',
  'electronics_admin',
]);

const deriveRole = (user) => {
  const username = String(user?.UserName || '').trim().toLowerCase();
  const dbRole = String(user?.Role || '').trim().toUpperCase();

  if (DEPARTMENT_ADMIN_USERNAMES.has(username)) {
    return 'dept_admin';
  }

  if (MAIN_ADMIN_USERNAMES.has(username) || dbRole === 'ADMIN') {
    return 'admin';
  }

  return 'user';
};

/**
 * POST /api/auth/login
 * Login endpoint for both Admin and User
 * Validates username and password, returns JWT token
 */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: 'Username and password are required',
      });
    }

    // Find user by username
    const user = await Admin.findOne({ UserName: username.trim() });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid username or password',
      });
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.Password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid username or password',
      });
    }

    const derivedRole = deriveRole(user);

    // Generate JWT token
    const token = jwt.sign(
      {
        id: user._id,
        username: user.UserName,
        role: derivedRole,
        name: user.AdminName,
        rooms: user.Rooms || '',
      },
      JWT_SECRET,
      { expiresIn: '24h' } // Token expires in 24 hours
    );

    // Return success response with token
    return res.json({
      success: true,
      token,
      user: {
        id: user._id,
        username: user.UserName,
        name: user.AdminName,
        role: derivedRole,
        rooms: user.Rooms || '',
        email: user.Email,
        mobileNumber: user.MobileNumber,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      error: 'Login failed',
      message: error.message,
    });
  }
});

/**
 * POST /api/auth/verify
 * Verify JWT token and return user data
 */
router.post('/verify', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Token required',
      });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) {
        return res.status(403).json({
          success: false,
          error: 'Invalid or expired token',
        });
      }

      return res.json({
        success: true,
        user: decoded,
      });
    });
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(500).json({
      success: false,
      error: 'Verification failed',
      message: error.message,
    });
  }
});

/**
 * POST /api/auth/change-password
 * Change user password (requires authentication)
 */
router.post('/change-password', async (req, res) => {
  try {
    const { username, oldPassword, newPassword } = req.body;

    if (!username || !oldPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'All fields are required',
      });
    }

    const user = await Admin.findOne({ UserName: username });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
      });
    }

    // Verify old password
    const isOldPasswordValid = await comparePassword(oldPassword, user.Password);

    if (!isOldPasswordValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid old password',
      });
    }

    // Hash and save new password
    user.Password = await hashPassword(newPassword);
    await user.save();

    return res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    console.error('Password change error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to change password',
      message: error.message,
    });
  }
});

module.exports = router;
