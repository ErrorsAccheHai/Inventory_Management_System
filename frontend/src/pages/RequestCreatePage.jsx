import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import { useAuth } from '../context/AuthContext';
import { createRequest } from '../utils/requestApi';
import '../styles/RequestManagement.css';

export default function RequestCreatePage() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'hardware',
    priority: 'medium',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.title.trim() || !form.description.trim()) {
      toast.error('Title and description are required');
      return;
    }

    try {
      setSubmitting(true);
      await createRequest(form, user.token);
      toast.success('Request submitted and routed to department admin');
      setForm({
        title: '',
        description: '',
        category: 'hardware',
        priority: 'medium',
      });
    } catch (error) {
      toast.error(error.message || 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <Navbar />
      <main className="main-content request-page-shell">
        <div className="request-page-head">
          <h2>Create Department Request</h2>
          <p>Requests are auto-routed by category (hardware/software/electronics).</p>
        </div>

        <div className="request-nav-links">
          <Link to="/dashboard/user-requests" className="nav-link">My Requests Dashboard</Link>
        </div>

        <form className="request-create-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="request-title">Title</label>
            <input
              id="request-title"
              type="text"
              value={form.title}
              onChange={(event) => handleChange('title', event.target.value)}
              placeholder="Enter request title"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="request-description">Description</label>
            <textarea
              id="request-description"
              rows={4}
              value={form.description}
              onChange={(event) => handleChange('description', event.target.value)}
              placeholder="Describe what is needed"
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="request-category">Category</label>
              <select
                id="request-category"
                value={form.category}
                onChange={(event) => handleChange('category', event.target.value)}
              >
                <option value="hardware">Hardware</option>
                <option value="software">Software</option>
                <option value="electronics">Electronics</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="request-priority">Priority</label>
              <select
                id="request-priority"
                value={form.priority}
                onChange={(event) => handleChange('priority', event.target.value)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Create Request'}
          </button>
        </form>
      </main>
    </div>
  );
}
