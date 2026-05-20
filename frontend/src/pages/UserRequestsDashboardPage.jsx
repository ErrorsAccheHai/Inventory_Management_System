import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import RequestTable from '../components/requests/RequestTable';
import { useAuth } from '../context/AuthContext';
import { addRequestComment, getUserRequests } from '../utils/requestApi';
import '../styles/RequestManagement.css';

export default function UserRequestsDashboardPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRequests = useCallback(async () => {
    if (!user?.id || !user?.token) return;

    try {
      setLoading(true);
      const response = await getUserRequests(user.id, user.token);
      setRequests(response.data || []);
    } catch (error) {
      toast.error(error.message || 'Unable to load requests');
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.token]);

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
      setRequests((prev) => prev.map((item) => ((item.id || item._id) === requestId ? updated : item)));
      toast.success('Comment added');
    } catch (error) {
      toast.error(error.message || 'Failed to add comment');
    }
  };

  return (
    <div className="container">
      <Navbar />
      <main className="main-content request-page-shell">
        <div className="request-page-head">
          <h2>User Requests Dashboard</h2>
          <p>Track your request status, progress, assigned admin, and comments.</p>
        </div>

        <div className="request-nav-links">
          <Link to="/requests/create" className="nav-link">Create New Request</Link>
        </div>

        {loading ? (
          <div className="loading-message">Loading requests...</div>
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
