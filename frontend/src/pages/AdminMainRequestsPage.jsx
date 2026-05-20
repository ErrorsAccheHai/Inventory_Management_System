import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import CategoryFilter from '../components/requests/CategoryFilter';
import RequestTable from '../components/requests/RequestTable';
import { useAuth } from '../context/AuthContext';
import { addRequestComment, getAdminRequests } from '../utils/requestApi';
import { getRequestRole, REQUEST_ROLES } from '../utils/requestRole';
import '../styles/RequestManagement.css';

export default function AdminMainRequestsPage() {
  const { user } = useAuth();
  const requestRole = useMemo(() => getRequestRole(user), [user]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ category: '', status: '', admin: '' });

  const isMainAdmin = requestRole === REQUEST_ROLES.MAIN_ADMIN;

  const fetchRequests = useCallback(async () => {
    if (!user?.token || !isMainAdmin) return;

    try {
      setLoading(true);
      const response = await getAdminRequests(filters, user.token);
      setRequests(response.data || []);
    } catch (error) {
      toast.error(error.message || 'Unable to load request monitoring data');
    } finally {
      setLoading(false);
    }
  }, [filters, isMainAdmin, user?.token]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    const intervalId = window.setInterval(fetchRequests, 15000);
    return () => window.clearInterval(intervalId);
  }, [fetchRequests]);

  const handleAddComment = async (requestId, message) => {
    try {
      const response = await addRequestComment({ requestId, message }, user.token);
      const updated = response.data;
      const id = updated.id || updated._id;
      setRequests((prev) => prev.map((item) => (((item.id || item._id) === id) ? updated : item)));
      toast.success('Comment added');
    } catch (error) {
      toast.error(error.message || 'Failed to add comment');
    }
  };

  if (!isMainAdmin) {
    return (
      <div className="container">
        <Navbar />
        <main className="main-content request-page-shell">
          <div className="error-container">
            <h2>Main admin access required</h2>
            <p>This page is restricted to the main admin role.</p>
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
          <h2>Main Admin Request Monitoring</h2>
          <p>Monitor all requests across hardware, software, and electronics departments.</p>
        </div>

        <div className="request-nav-links">
          <Link to="/dashboard/admin-department" className="nav-link">Department Admin View</Link>
        </div>

        <CategoryFilter
          filters={filters}
          onChange={(field, value) => setFilters((prev) => ({ ...prev, [field]: value }))}
          showAdminFilter
        />

        {loading ? (
          <div className="loading-message">Loading all requests...</div>
        ) : (
          <RequestTable
            requests={requests}
            showActions={false}
            showComments
            onAddComment={handleAddComment}
            allowProgressEdit={false}
          />
        )}
      </main>
    </div>
  );
}
