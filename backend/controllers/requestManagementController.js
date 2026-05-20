const { Types } = require('mongoose');
const { RequestRouting, REQUEST_STATUSES, REQUEST_PRIORITIES, REQUEST_CATEGORIES } = require('../models/RequestRouting');
const {
  REQUEST_ROLE_MAIN_ADMIN,
  REQUEST_ROLE_HARDWARE_ADMIN,
  REQUEST_ROLE_SOFTWARE_ADMIN,
  REQUEST_ROLE_ELECTRONICS_ADMIN,
  DEPARTMENT_ROLE_BY_CATEGORY,
  getAssignedAdminForCategory,
} = require('../middleware/requestRole');

const DEPARTMENT_ROLES = [
  REQUEST_ROLE_HARDWARE_ADMIN,
  REQUEST_ROLE_SOFTWARE_ADMIN,
  REQUEST_ROLE_ELECTRONICS_ADMIN,
];

const sanitizeProgressByStatus = (status, progress) => {
  const normalizedStatus = String(status || '').toLowerCase();

  if (normalizedStatus === 'pending') {
    return 0;
  }
  if (normalizedStatus === 'resolved') {
    return 100;
  }
  if (normalizedStatus === 'rejected') {
    return 0;
  }

  const numericProgress = Number(progress);
  if (Number.isNaN(numericProgress)) {
    return 20;
  }

  return Math.max(20, Math.min(90, Math.round(numericProgress)));
};

const normalizeRequest = (requestDoc) => {
  const request = requestDoc?.toObject ? requestDoc.toObject() : requestDoc;
  return {
    ...request,
    id: request?._id,
  };
};

const createRequest = async (req, res) => {
  try {
    const { title, description, category, priority } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({
        success: false,
        error: 'title, description, and category are required',
      });
    }

    const normalizedCategory = String(category).trim().toLowerCase();
    if (!REQUEST_CATEGORIES.includes(normalizedCategory)) {
      return res.status(400).json({
        success: false,
        error: 'category must be one of: hardware, software, electronics',
      });
    }

    const assignee = await getAssignedAdminForCategory(normalizedCategory);
    if (!assignee) {
      return res.status(400).json({
        success: false,
        error: `No department admin configured for category: ${normalizedCategory}`,
      });
    }

    const normalizedPriority = REQUEST_PRIORITIES.includes(String(priority || '').toLowerCase())
      ? String(priority).toLowerCase()
      : 'medium';

    const created = await RequestRouting.create({
      title: String(title).trim(),
      description: String(description).trim(),
      category: normalizedCategory,
      createdBy: req.user.id,
      assignedTo: assignee._id,
      assignedToUsername: assignee.UserName,
      status: 'pending',
      progress: 0,
      priority: normalizedPriority,
      comments: [],
    });

    return res.status(201).json({
      success: true,
      data: normalizeRequest(created),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to create request',
      message: error.message,
    });
  }
};

const getUserRequests = async (req, res) => {
  try {
    const { id } = req.params;
    const requesterId = String(id || '').trim();

    if (!Types.ObjectId.isValid(requesterId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user id',
      });
    }

    const isOwner = String(req.user.id) === requesterId;
    const isMainAdmin = req.requestRole === REQUEST_ROLE_MAIN_ADMIN;

    if (!isOwner && !isMainAdmin) {
      return res.status(403).json({
        success: false,
        error: 'You can view only your own requests',
      });
    }

    const requests = await RequestRouting.find({ createdBy: requesterId })
      .populate('createdBy', 'UserName AdminName')
      .populate('assignedTo', 'UserName AdminName')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: requests.map(normalizeRequest),
      count: requests.length,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch user requests',
      message: error.message,
    });
  }
};

const getAdminRequests = async (req, res) => {
  try {
    const { category, status, admin } = req.query;

    const filter = {};
    if (category) {
      filter.category = String(category).toLowerCase();
    }
    if (status) {
      filter.status = String(status).toLowerCase();
    }
    if (admin) {
      filter.assignedToUsername = String(admin).toLowerCase();
    }

    if (req.requestRole === REQUEST_ROLE_MAIN_ADMIN) {
      // full access, no extra filter
    } else if (DEPARTMENT_ROLES.includes(req.requestRole)) {
      filter.assignedTo = req.user.id;
    } else {
      return res.status(403).json({
        success: false,
        error: 'Admin access required',
      });
    }

    const requests = await RequestRouting.find(filter)
      .populate('createdBy', 'UserName AdminName')
      .populate('assignedTo', 'UserName AdminName')
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      data: requests.map(normalizeRequest),
      count: requests.length,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch admin requests',
      message: error.message,
    });
  }
};

const updateRequestStatus = async (req, res) => {
  try {
    const { requestId, status } = req.body;

    if (!requestId || !status) {
      return res.status(400).json({
        success: false,
        error: 'requestId and status are required',
      });
    }

    const normalizedStatus = String(status).toLowerCase();
    if (!REQUEST_STATUSES.includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        error: 'status must be one of: pending, in_progress, resolved, rejected',
      });
    }

    const request = await RequestRouting.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        error: 'Request not found',
      });
    }

    const isMainAdmin = req.requestRole === REQUEST_ROLE_MAIN_ADMIN;
    const isAssignedAdmin = String(request.assignedTo) === String(req.user.id);

    if (!isMainAdmin && !isAssignedAdmin) {
      return res.status(403).json({
        success: false,
        error: 'Only assigned admin can update this request',
      });
    }

    request.status = normalizedStatus;
    request.progress = sanitizeProgressByStatus(normalizedStatus, request.progress);

    if (normalizedStatus === 'in_progress' && request.progress < 20) {
      request.progress = 20;
    }

    await request.save();

    return res.json({
      success: true,
      data: normalizeRequest(request),
      message: 'Request status updated successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to update request status',
      message: error.message,
    });
  }
};

const updateRequestProgress = async (req, res) => {
  try {
    const { requestId, progress } = req.body;

    if (!requestId || progress === undefined || progress === null) {
      return res.status(400).json({
        success: false,
        error: 'requestId and progress are required',
      });
    }

    const request = await RequestRouting.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        error: 'Request not found',
      });
    }

    const isMainAdmin = req.requestRole === REQUEST_ROLE_MAIN_ADMIN;
    const isAssignedAdmin = String(request.assignedTo) === String(req.user.id);
    if (!isMainAdmin && !isAssignedAdmin) {
      return res.status(403).json({
        success: false,
        error: 'Only assigned admin can update this request',
      });
    }

    if (request.status !== 'in_progress') {
      return res.status(400).json({
        success: false,
        error: 'Progress can be updated only for in_progress requests',
      });
    }

    const normalizedProgress = sanitizeProgressByStatus('in_progress', progress);
    request.progress = normalizedProgress;
    await request.save();

    return res.json({
      success: true,
      data: normalizeRequest(request),
      message: 'Request progress updated successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to update request progress',
      message: error.message,
    });
  }
};

const addRequestComment = async (req, res) => {
  try {
    const { requestId, message } = req.body;

    if (!requestId || !message) {
      return res.status(400).json({
        success: false,
        error: 'requestId and message are required',
      });
    }

    const request = await RequestRouting.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        error: 'Request not found',
      });
    }

    const isMainAdmin = req.requestRole === REQUEST_ROLE_MAIN_ADMIN;
    const isAssignedAdmin = String(request.assignedTo) === String(req.user.id);
    const isCreator = String(request.createdBy) === String(req.user.id);

    if (!isMainAdmin && !isAssignedAdmin && !isCreator) {
      return res.status(403).json({
        success: false,
        error: 'You are not allowed to comment on this request',
      });
    }

    request.comments.push({
      userId: req.user.id,
      message: String(message).trim(),
      timestamp: new Date(),
    });

    await request.save();

    const populated = await RequestRouting.findById(request._id)
      .populate('createdBy', 'UserName AdminName')
      .populate('assignedTo', 'UserName AdminName')
      .populate('comments.userId', 'UserName AdminName')
      .lean();

    return res.status(201).json({
      success: true,
      data: normalizeRequest(populated),
      message: 'Comment added successfully',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Failed to add comment',
      message: error.message,
    });
  }
};

module.exports = {
  createRequest,
  getUserRequests,
  getAdminRequests,
  updateRequestStatus,
  updateRequestProgress,
  addRequestComment,
};
