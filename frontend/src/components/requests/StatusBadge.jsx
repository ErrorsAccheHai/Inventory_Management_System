import React from 'react';

const labelByStatus = {
  pending: 'Pending',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

export default function StatusBadge({ status = 'pending' }) {
  const normalizedStatus = String(status || 'pending').toLowerCase();
  const label = labelByStatus[normalizedStatus] || normalizedStatus;

  return <span className={`request-status-badge ${normalizedStatus}`}>{label}</span>;
}
