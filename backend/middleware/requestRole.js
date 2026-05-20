const { Admin } = require('../models');

const REQUEST_ROLE_USER = 'user';
const REQUEST_ROLE_MAIN_ADMIN = 'main_admin';
const REQUEST_ROLE_HARDWARE_ADMIN = 'hardware_admin';
const REQUEST_ROLE_SOFTWARE_ADMIN = 'software_admin';
const REQUEST_ROLE_ELECTRONICS_ADMIN = 'electronics_admin';

const DEPARTMENT_ROLE_BY_CATEGORY = {
  hardware: REQUEST_ROLE_HARDWARE_ADMIN,
  software: REQUEST_ROLE_SOFTWARE_ADMIN,
  electronics: REQUEST_ROLE_ELECTRONICS_ADMIN,
};

const DEPARTMENT_USERNAME_BY_ROLE = {
  [REQUEST_ROLE_HARDWARE_ADMIN]: 'hardware_admin',
  [REQUEST_ROLE_SOFTWARE_ADMIN]: 'software_admin',
  [REQUEST_ROLE_ELECTRONICS_ADMIN]: 'electronics_admin',
};

const getRequestRoleFromUser = (user) => {
  const username = String(user?.username || '').trim().toLowerCase();

  if (username === 'admin' || username === 'main_admin') {
    return REQUEST_ROLE_MAIN_ADMIN;
  }

  if (username === 'hardware_admin') {
    return REQUEST_ROLE_HARDWARE_ADMIN;
  }

  if (username === 'software_admin') {
    return REQUEST_ROLE_SOFTWARE_ADMIN;
  }

  if (username === 'electronics_admin') {
    return REQUEST_ROLE_ELECTRONICS_ADMIN;
  }

  return REQUEST_ROLE_USER;
};

const attachRequestRole = async (req, res, next) => {
  try {
    req.requestRole = getRequestRoleFromUser(req.user);
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to resolve request role',
      message: error.message,
    });
  }
};

const requireRequestRoles = (allowedRoles = []) => (req, res, next) => {
  if (!req.requestRole) {
    return res.status(401).json({
      success: false,
      error: 'Request role unavailable',
    });
  }

  if (!allowedRoles.includes(req.requestRole)) {
    return res.status(403).json({
      success: false,
      error: 'You are not allowed to perform this action',
    });
  }

  return next();
};

const getAssignedAdminForCategory = async (category) => {
  const departmentRole = DEPARTMENT_ROLE_BY_CATEGORY[String(category || '').toLowerCase()];

  if (!departmentRole) {
    return null;
  }

  const username = DEPARTMENT_USERNAME_BY_ROLE[departmentRole];
  // Use case-insensitive search for username to avoid mismatches caused by DB casing
  const admin = await Admin.findOne({ UserName: { $regex: `^${username}$`, $options: 'i' } }).select('_id UserName AdminName').lean();

  if (!admin) {
    return null;
  }

  return {
    ...admin,
    requestRole: departmentRole,
  };
};

module.exports = {
  REQUEST_ROLE_USER,
  REQUEST_ROLE_MAIN_ADMIN,
  REQUEST_ROLE_HARDWARE_ADMIN,
  REQUEST_ROLE_SOFTWARE_ADMIN,
  REQUEST_ROLE_ELECTRONICS_ADMIN,
  DEPARTMENT_ROLE_BY_CATEGORY,
  DEPARTMENT_USERNAME_BY_ROLE,
  getRequestRoleFromUser,
  attachRequestRole,
  requireRequestRoles,
  getAssignedAdminForCategory,
};
