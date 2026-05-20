// ============================================
// AUTHENTICATION MIDDLEWARE
// Validates JWT tokens and protects routes
// ============================================
const jwt = require('jsonwebtoken');

// Secret key for JWT (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'scis-inventory-secret-key-2026';

/**
 * Middleware to verify JWT token
 * Adds user data to req.user if valid
 */
const authenticateToken = (req, res, next) => {
  try {
    // Get token from Authorization header: "Bearer <token>"
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Access token required',
      });
    }

    // Verify token
    jwt.verify(token, JWT_SECRET, (err, decoded) => {
      if (err) {
        return res.status(403).json({
          success: false,
          error: 'Invalid or expired token',
        });
      }

      // Add user data to request
      req.user = decoded;
      next();
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Authentication failed',
      message: error.message,
    });
  }
};

/**
 * Middleware to check if user has admin role
 * Must be used after authenticateToken
 */
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  }

  const role = String(req.user.role || '').toLowerCase();
  if (role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Admin access required',
    });
  }

  next();
};

/**
 * Middleware to check if user has user role (room-level access)
 * Must be used after authenticateToken
 */
const requireUser = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  }
  // Allow USER and ADMIN (ADMIN can act as user)
  const role = String(req.user.role || '').toLowerCase();
  if (role !== 'user' && role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'User access required',
    });
  }
  next();
};

/**
 * Middleware to allow both admin and user roles
 * Must be used after authenticateToken
 */
const requireAuth = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  }
  next();
};

module.exports = {
  authenticateToken,
  requireAdmin,
  requireUser,
  requireAuth,
  JWT_SECRET,
};
