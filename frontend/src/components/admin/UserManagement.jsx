import React, { useState, useEffect } from "react";
import "../../styles/UserManagement.css";
import { useAuth } from "../../context/AuthContext";

export default function UserManagement({ admins, onRefresh }) {
  const { getAuthHeaders } = useAuth();
  const [editingUser, setEditingUser] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null); // null = not searched yet
  const [searching, setSearching] = useState(false);
  const [formData, setFormData] = useState({
    adminName: '',
    userName: '',
    email: '',
    mobileNumber: '',
    password: '',
    rooms: []
  });

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/rooms', {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      if (data.success) {
        setRooms(data.data);
      }
    } catch (error) {
      console.error('Error fetching rooms:', error);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `http://localhost:3001/api/admins/search?q=${encodeURIComponent(q)}`,
        { headers: getAuthHeaders() }
      );
      const data = await res.json();
      if (data.success) {
        setSearchResults(data.data);
      } else {
        alert('Search failed: ' + data.error);
      }
    } catch (err) {
      alert('Search error: ' + err.message);
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchResults(null);
  };

  const handleEdit = (admin) => {
    const roomsArray = (admin.Rooms || "")
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);
    
    console.log('Editing admin:', admin);
    console.log('Admin _id:', admin._id);
    console.log('Admin ID:', admin.ID);
    
    setEditingUser({
      ...admin,
      _id: admin._id || admin.ID, // Ensure _id is set
      roomsArray: roomsArray
    });
  };

  const handleSave = async (userId) => {
    try {
      console.log('Saving user with ID:', userId);
      console.log('Update data:', {
        adminName: editingUser.AdminName,
        userName: editingUser.UserName,
        email: editingUser.Email,
        mobileNumber: editingUser.MobileNumber,
        rooms: editingUser.roomsArray
      });
      
      const response = await fetch(`http://localhost:3001/api/admins/${userId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          adminName: editingUser.AdminName,
          userName: editingUser.UserName,
          email: editingUser.Email,
          mobileNumber: editingUser.MobileNumber,
          rooms: editingUser.roomsArray
        }),
      });

      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Response data:', data);
      
      if (data.success) {
        alert('User updated successfully!');
        setEditingUser(null);
        if (onRefresh) onRefresh();
      } else {
        console.error('Update failed:', data);
        alert('Failed to update user: ' + (data.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error updating user:', error);
      alert('Error updating user: ' + error.message + '. Make sure backend is running on port 3001.');
    }
  };

  const handleDelete = async (userId, userName) => {
    if (!confirm(`Are you sure you want to delete user "${userName}"?`)) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:3001/api/admins/${userId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      const data = await response.json();
      
      if (data.success) {
        alert('User deleted successfully!');
        if (onRefresh) onRefresh();
      } else {
        alert('Failed to delete user: ' + data.error);
      }
    } catch (error) {
      alert('Error deleting user: ' + error.message);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    
    try {
      const response = await fetch('http://localhost:3001/api/admins', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      
      if (data.success) {
        alert('User created successfully!');
        setShowAddForm(false);
        setFormData({
          adminName: '',
          userName: '',
          email: '',
          mobileNumber: '',
          password: '',
          rooms: []
        });
        if (onRefresh) onRefresh();
      } else {
        alert('Failed to create user: ' + data.error);
      }
    } catch (error) {
      alert('Error creating user: ' + error.message);
    }
  };

  const toggleRoom = (roomNumber) => {
    if (editingUser) {
      const rooms = editingUser.roomsArray || [];
      const newRooms = rooms.includes(roomNumber)
        ? rooms.filter(r => r !== roomNumber)
        : [...rooms, roomNumber];
      
      console.log('Toggling room:', roomNumber, 'New rooms:', newRooms);
      
      setEditingUser({
        ...editingUser,
        roomsArray: newRooms
      });
    }
  };

  const toggleFormRoom = (roomNumber) => {
    const currentRooms = formData.rooms || [];
    const newRooms = currentRooms.includes(roomNumber)
      ? currentRooms.filter(r => r !== roomNumber)
      : [...currentRooms, roomNumber];
    
    setFormData({
      ...formData,
      rooms: newRooms
    });
  };

  // Use search results if a search was performed, otherwise show all admins
  const displayAdmins = searchResults !== null ? searchResults : admins;

  return (
    <div className="user-management-container">
      <div className="management-header">
        <h3><i className="fas fa-users-cog" /> User Management</h3>
        <button className="btn-primary" onClick={() => setShowAddForm(!showAddForm)}>
          <i className="fas fa-user-plus" /> {showAddForm ? 'Cancel' : 'Add New User'}
        </button>
      </div>

      {/* Search Bar */}
      <form className="user-search-bar" onSubmit={handleSearch}>
        <div className="user-search-input-wrap">
          <i className="fas fa-search user-search-icon" />
          <input
            type="text"
            className="user-search-input"
            placeholder="Search by username or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="user-search-clear"
              onClick={clearSearch}
              title="Clear search"
            >
              <i className="fas fa-times" />
            </button>
          )}
        </div>
        <button type="submit" className="btn-primary user-search-btn" disabled={searching}>
          {searching ? <i className="fas fa-spinner fa-spin" /> : <i className="fas fa-search" />}
          {searching ? ' Searching...' : ' Search'}
        </button>
      </form>

      {searchResults !== null && (
        <p className="search-result-info">
          {searchResults.length === 0
            ? 'No users found matching your search.'
            : `Found ${searchResults.length} user${searchResults.length !== 1 ? 's' : ''} matching "${searchQuery}"`}
          {' '}
          <button className="link-btn" onClick={clearSearch}>Show all</button>
        </p>
      )}

      {showAddForm && (
        <div className="add-user-form">
          <h4><i className="fas fa-user-plus" /> Create New User</h4>
          <form onSubmit={handleAddUser}>
            <div className="form-row">
              <div className="form-group">
                <label>Real Name / Full Name *</label>
                <input
                  type="text"
                  value={formData.adminName}
                  onChange={(e) => setFormData({...formData, adminName: e.target.value})}
                  placeholder="e.g., John Doe"
                  required
                />
              </div>
              <div className="form-group">
                <label>Username (Login ID) *</label>
                <input
                  type="text"
                  value={formData.userName}
                  onChange={(e) => setFormData({...formData, userName: e.target.value})}
                  placeholder="e.g., john.doe"
                  required
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  placeholder="john@example.com"
                />
              </div>
              <div className="form-group">
                <label>Mobile Number</label>
                <input
                  type="tel"
                  value={formData.mobileNumber}
                  onChange={(e) => setFormData({...formData, mobileNumber: e.target.value})}
                  placeholder="1234567890"
                />
              </div>
            </div>
            <div className="form-group">
              <label>Password *</label>
              <input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({...formData, password: e.target.value})}
                placeholder="Enter password"
                required
              />
            </div>
            <div className="form-group room-allocation-section">
              <label className="required-label">
                <i className="fas fa-door-open" /> Allocate Rooms to User *
              </label>
              <p className="help-text">Select specific rooms this user can access. Room owners/users must have at least one assigned room.</p>
              <div className="room-selector">
                {rooms.length === 0 ? (
                  <p className="no-rooms-message">
                    <i className="fas fa-info-circle" /> No rooms available. Please add rooms first.
                  </p>
                ) : (
                  rooms.map((room) => (
                    <label key={room._id} className="room-checkbox">
                      <input
                        type="checkbox"
                        checked={(formData.rooms || []).includes(room.roomNumber)}
                        onChange={() => toggleFormRoom(room.roomNumber)}
                      />
                      <span className="room-label">
                        <strong>{room.roomNumber}</strong>
                        <small>{room.building}</small>
                      </span>
                    </label>
                  ))
                )}
              </div>
              <div className="selected-rooms-summary">
                <strong>Selected Rooms:</strong> 
                {(formData.rooms || []).length === 0 ? (
                  <span className="warning-text"> None (at least one room is required)</span>
                ) : (
                  <span className="success-text"> {formData.rooms.length} room(s) - {formData.rooms.join(', ')}</span>
                )}
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn-primary">
                <i className="fas fa-save" /> Create User
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-grid">
        {displayAdmins.map((admin) => {
          const assignedRooms = (admin.Rooms || "")
            .split(",")
            .map((r) => r.trim())
            .filter(Boolean);
          const isSystemAdmin = String(admin.UserName || '').toLowerCase() === 'admin';
          
          const isEditing = editingUser && editingUser._id === admin._id;
          const adminId = admin._id || admin.ID;

          return (
            <div className="admin-card" key={adminId}>
              <div className="admin-header">
                <h4>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editingUser.AdminName}
                      onChange={(e) => setEditingUser({...editingUser, AdminName: e.target.value})}
                      className="edit-input"
                      placeholder="Full Name"
                    />
                  ) : (
                    admin.AdminName || admin.UserName
                  )}
                  <span className="admin-id">ID: {adminId}</span>
                </h4>
                <div className="admin-actions">
                  {isEditing ? (
                    <>
                      <button 
                        className="btn-save" 
                        onClick={() => handleSave(adminId)}
                        title="Save Changes"
                      >
                        <i className="fas fa-check" /> <span>Save</span>
                      </button>
                      <button 
                        className="btn-cancel" 
                        onClick={() => setEditingUser(null)}
                        title="Cancel Editing"
                      >
                        <i className="fas fa-times" /> <span>Cancel</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button 
                        className="btn-edit" 
                        onClick={() => handleEdit(admin)}
                        title="Edit User"
                      >
                        <i className="fas fa-edit" /> <span>Edit</span>
                      </button>
                      {!isSystemAdmin && (
                        <button 
                          className="btn-delete" 
                          onClick={() => handleDelete(adminId, admin.UserName)}
                          title="Delete User"
                        >
                          <i className="fas fa-trash" /> <span>Delete</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="admin-details">
                <p>
                  <strong>
                    <i className="fas fa-user" /> Username:
                  </strong>{" "}
                  {isEditing ? (
                    <input
                      type="text"
                      value={editingUser.UserName}
                      onChange={(e) => setEditingUser({...editingUser, UserName: e.target.value})}
                      className="edit-input-small"
                    />
                  ) : (
                    admin.UserName
                  )}
                </p>
                <p>
                  <strong>
                    <i className="fas fa-envelope" /> Email:
                  </strong>{" "}
                  {isEditing ? (
                    <input
                      type="email"
                      value={editingUser.Email || ''}
                      onChange={(e) => setEditingUser({...editingUser, Email: e.target.value})}
                      className="edit-input-small"
                    />
                  ) : (
                    admin.Email || 'Not set'
                  )}
                </p>
                <p>
                  <strong>
                    <i className="fas fa-phone" /> Mobile:
                  </strong>{" "}
                  {isEditing ? (
                    <input
                      type="tel"
                      value={editingUser.MobileNumber || ''}
                      onChange={(e) => setEditingUser({...editingUser, MobileNumber: e.target.value})}
                      className="edit-input-small"
                    />
                  ) : (
                    admin.MobileNumber || 'Not set'
                  )}
                </p>
                <p>
                  <strong>
                    <i className="fas fa-shield-alt" /> Access:
                  </strong>{" "}
                  {isSystemAdmin ? "System Admin" : "Room Owner"}
                </p>
                <p>
                  <strong>
                    <i className="fas fa-calendar" /> Registered:
                  </strong>{" "}
                  {admin.AdminRegdate
                    ? new Date(admin.AdminRegdate).toLocaleDateString()
                    : ""}
                </p>
                <div className="admin-rooms">
                  <strong>
                    <i className="fas fa-door-closed" /> Assigned Rooms:
                  </strong>
                  {isEditing ? (
                    <div className="room-editor">
                      <p className="help-text">
                        <i className="fas fa-info-circle" /> Select rooms to grant access.
                      </p>
                      <div className="room-checkboxes">
                        {rooms.length === 0 ? (
                          <p className="no-rooms-message">No rooms available in system</p>
                        ) : (
                          rooms.map((r) => {
                            const currentRooms = editingUser.roomsArray || [];
                            return (
                              <label key={r._id} className="room-checkbox">
                                <input
                                  type="checkbox"
                                  checked={currentRooms.includes(r.roomNumber)}
                                  onChange={() => toggleRoom(r.roomNumber)}
                                />
                                <span className="room-label">
                                  <strong>{r.roomNumber}</strong>
                                  <small>{r.building}</small>
                                </span>
                              </label>
                            );
                          })
                        )}
                      </div>
                      <div className="selected-rooms-summary edit-mode">
                        <strong>Currently Selected:</strong>
                        {(editingUser.roomsArray || []).length === 0 ? (
                          <span className="warning-text"> None (at least one room is required)</span>
                        ) : (
                          <span className="success-text"> {editingUser.roomsArray.length} room(s) - {editingUser.roomsArray.join(', ')}</span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="room-tags">
                        {assignedRooms.length === 0 && <span className="room-tag all-rooms">No Rooms</span>}
                        {assignedRooms.map((room) => (
                          <span className="room-tag" key={room}>
                            {room}
                          </span>
                        ))}
                      </div>
                      <div className="room-count">
                        Total: {assignedRooms.length === 0 ? "0 rooms" : `${assignedRooms.length} room${assignedRooms.length !== 1 ? 's' : ''}`}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
