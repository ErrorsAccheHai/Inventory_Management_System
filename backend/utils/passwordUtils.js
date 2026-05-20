// ============================================
// PASSWORD UTILITIES
// Handles password hashing and verification using bcrypt
// ============================================
const bcrypt = require('bcryptjs');

/**
 * Hash a plain text password
 * @param {string} password - Plain text password
 * @returns {Promise<string>} - Hashed password
 */
const hashPassword = async (password) => {
  try {
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    return hashedPassword;
  } catch (error) {
    throw new Error('Error hashing password: ' + error.message);
  }
};

/**
 * Compare plain text password with hashed password
 * @param {string} plainPassword - Plain text password from user input
 * @param {string} hashedPassword - Hashed password from database
 * @returns {Promise<boolean>} - True if passwords match
 */
const comparePassword = async (plainPassword, hashedPassword) => {
  try {
    const isMatch = await bcrypt.compare(plainPassword, hashedPassword);
    return isMatch;
  } catch (error) {
    throw new Error('Error comparing passwords: ' + error.message);
  }
};

/**
 * Generate default user password
 * @returns {string} - Default password for users
 */
const getDefaultUserPassword = () => {
  return 'scis@2022';
};

module.exports = {
  hashPassword,
  comparePassword,
  getDefaultUserPassword,
};
