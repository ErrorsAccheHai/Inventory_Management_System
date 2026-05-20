import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import CategoryFilter from '../components/requests/CategoryFilter';
import RequestTable from '../components/requests/RequestTable';
import { useAuth } from '../context/AuthContext';
import {
  addRequestComment,
  getAdminRequests,
  updateRequestProgress,
  updateRequestStatus,
} from '../utils/requestApi';
import { getCategoryForDepartmentRole, getRequestRole, REQUEST_ROLES } from '../utils/requestRole';
import '../styles/RequestManagement.css';

export default function AdminDepartmentRequestsPage() {
  const { user } = useAuth();
  const requestRole = useMemo(() => getRequestRole(user), [user]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    category: getCategoryForDepartmentRole(requestRole),
    status: '',
    admin: '',
  });

  const isDepartmentAdmin = [
    REQUEST_ROLES.HARDWARE_ADMIN,
    REQUEST_ROLES.SOFTWARE_ADMIN,
    REQUEST_ROLES.ELECTRONICS_ADMIN,
  ].includes(requestRole);

  const fetchRequests = useCallback(async () => {
    if (!user?.token || !isDepartmentAdmin) return;

    try {
      setLoading(true);
      const response = await getAdminRequests(filters, user.token);
      setRequests(response.data || []);
    } catch (error) {
      toast.error(error.message || 'Unable to load department requests');
    } finally {
      setLoading(false);
    }
  }, [filters, isDepartmentAdmin, user?.token]);

  useEffect(() => {
    setFilters((prev) => ({ ...prev, category: getCategoryForDepartmentRole(requestRole) }));
  }, [requestRole]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    const intervalId = window.setInterval(fetchRequests, 15000);
    return () => window.clearInterval(intervalId);
  }, [fetchRequests]);

  const updateRequestInState = (updatedRequest) => {
    const id = updatedRequest.id || updatedRequest._id;
    setRequests((prev) => prev.map((req) => (((req.id || req._id) === id) ? updatedRequest : req)));
  };

  const handleStartWork = async (requestId) => {
    try {
      const response = await updateRequestStatus({ requestId, status: 'in_progress' }, user.token);
      updateRequestInState(response.data);
      toast.success('Request moved to in progress');
    } catch (error) {
      toast.error(error.message || 'Failed to start work');
    }
  };

  const handleResolve = async (requestId) => {
    try {
      const response = await updateRequestStatus({ requestId, status: 'resolved' }, user.token);
      updateRequestInState(response.data);
      toast.success('Request resolved');
    } catch (error) {
      toast.error(error.message || 'Failed to resolve request');
    }
  };

  const handleReject = async (requestId) => {
    try {
      const response = await updateRequestStatus({ requestId, status: 'rejected' }, user.token);
      updateRequestInState(response.data);
      toast.success('Request rejected');
    } catch (error) {
      toast.error(error.message || 'Failed to reject request');
    }
  };

  const handleProgressUpdate = async (requestId, progress) => {
    try {
      const response = await updateRequestProgress({ requestId, progress }, user.token);
      updateRequestInState(response.data);
      toast.success('Progress updated');
    } catch (error) {
      toast.error(error.message || 'Failed to update progress');
    }
  };

  const handleAddComment = async (requestId, message) => {
    try {
      const response = await addRequestComment({ requestId, message }, user.token);
      updateRequestInState(response.data);
      toast.success('Comment added');
    } catch (error) {
      toast.error(error.message || 'Failed to add comment');
    }
  };

  if (!isDepartmentAdmin) {
    return (
      <div className="container">
        <Navbar />
        <main className="main-content request-page-shell">
          <div className="error-container">
            <h2>Department admin access required</h2>
            <p>This page is only for hardware/software/electronics admins.</p>
            <Link to="/" className="btn-primary">Go Home</Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="container">
      <Navbar />
      <main className="main-content request-page-shell">
        <div className="request-page-head">
          <h2>Department Request Dashboard</h2>
          <p>Manage requests assigned to your department with status, progress, and comments.</p>
        </div>

        <div className="request-nav-links">
          <Link to="/dashboard/admin-main" className="nav-link">Main Admin View</Link>
        </div>

        <CategoryFilter
          filters={filters}
          onChange={(field, value) => setFilters((prev) => ({ ...prev, [field]: value }))}
          showAdminFilter={false}
        />

        {loading ? (
          <div className="loading-message">Loading assigned requests...</div>
        ) : (
          <RequestTable
            requests={requests}
            showActions
            showComments
            onStartWork={handleStartWork}
            onResolve={handleResolve}
            onReject={handleReject}
            onProgressUpdate={handleProgressUpdate}
            onAddComment={handleAddComment}
            allowProgressEdit
          />
        )}
      </main>
    </div>
  );
}
