const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const {
  attachRequestRole,
  requireRequestRoles,
  REQUEST_ROLE_USER,
  REQUEST_ROLE_MAIN_ADMIN,
  REQUEST_ROLE_HARDWARE_ADMIN,
  REQUEST_ROLE_SOFTWARE_ADMIN,
  REQUEST_ROLE_ELECTRONICS_ADMIN,
} = require('../middleware/requestRole');
const {
  createRequest,
  getUserRequests,
  getAdminRequests,
  updateRequestStatus,
  updateRequestProgress,
  addRequestComment,
} = require('../controllers/requestManagementController');

const router = express.Router();

router.use(authenticateToken, attachRequestRole);

router.post(
  '/create',
  requireRequestRoles([
    REQUEST_ROLE_USER,
    REQUEST_ROLE_MAIN_ADMIN,
    REQUEST_ROLE_HARDWARE_ADMIN,
    REQUEST_ROLE_SOFTWARE_ADMIN,
    REQUEST_ROLE_ELECTRONICS_ADMIN,
  ]),
  createRequest
);

router.get(
  '/user/:id',
  requireRequestRoles([
    REQUEST_ROLE_USER,
    REQUEST_ROLE_MAIN_ADMIN,
    REQUEST_ROLE_HARDWARE_ADMIN,
    REQUEST_ROLE_SOFTWARE_ADMIN,
    REQUEST_ROLE_ELECTRONICS_ADMIN,
  ]),
  getUserRequests
);

router.get(
  '/admin',
  requireRequestRoles([
    REQUEST_ROLE_MAIN_ADMIN,
    REQUEST_ROLE_HARDWARE_ADMIN,
    REQUEST_ROLE_SOFTWARE_ADMIN,
    REQUEST_ROLE_ELECTRONICS_ADMIN,
  ]),
  getAdminRequests
);

router.patch(
  '/update-status',
  requireRequestRoles([
    REQUEST_ROLE_MAIN_ADMIN,
    REQUEST_ROLE_HARDWARE_ADMIN,
    REQUEST_ROLE_SOFTWARE_ADMIN,
    REQUEST_ROLE_ELECTRONICS_ADMIN,
  ]),
  updateRequestStatus
);

router.patch(
  '/update-progress',
  requireRequestRoles([
    REQUEST_ROLE_MAIN_ADMIN,
    REQUEST_ROLE_HARDWARE_ADMIN,
    REQUEST_ROLE_SOFTWARE_ADMIN,
    REQUEST_ROLE_ELECTRONICS_ADMIN,
  ]),
  updateRequestProgress
);

router.post(
  '/comment',
  requireRequestRoles([
    REQUEST_ROLE_USER,
    REQUEST_ROLE_MAIN_ADMIN,
    REQUEST_ROLE_HARDWARE_ADMIN,
    REQUEST_ROLE_SOFTWARE_ADMIN,
    REQUEST_ROLE_ELECTRONICS_ADMIN,
  ]),
  addRequestComment
);

module.exports = router;
