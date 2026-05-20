import React from 'react';

const CATEGORY_OPTIONS = [
  { value: '', label: 'All Categories' },
  { value: 'hardware', label: 'Hardware' },
  { value: 'software', label: 'Software' },
  { value: 'electronics', label: 'Electronics' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

const ADMIN_OPTIONS = [
  { value: '', label: 'All Admins' },
  { value: 'hardware_admin', label: 'Hardware Admin' },
  { value: 'software_admin', label: 'Software Admin' },
  { value: 'electronics_admin', label: 'Electronics Admin' },
];

export default function CategoryFilter({
  filters,
  onChange,
  showAdminFilter = false,
}) {
  return (
    <div className="request-filter-row">
      <select
        className="filter-select"
        value={filters.category}
        onChange={(event) => onChange('category', event.target.value)}
      >
        {CATEGORY_OPTIONS.map((option) => (
          <option key={option.value || 'all-categories'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <select
        className="filter-select"
        value={filters.status}
        onChange={(event) => onChange('status', event.target.value)}
      >
        {STATUS_OPTIONS.map((option) => (
          <option key={option.value || 'all-statuses'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {showAdminFilter && (
        <select
          className="filter-select"
          value={filters.admin}
          onChange={(event) => onChange('admin', event.target.value)}
        >
          {ADMIN_OPTIONS.map((option) => (
            <option key={option.value || 'all-admins'} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
