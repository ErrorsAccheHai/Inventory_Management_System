import React, { useState, useEffect } from 'react';
import '../../styles/AdminForms.css';

function getAuthHeaders() {
  const stored = localStorage.getItem('auth');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (parsed?.token) return { Authorization: `Bearer ${parsed.token}`, 'Content-Type': 'application/json' };
    } catch (_) {}
  }
  return { 'Content-Type': 'application/json' };
}

export default function RoomSetup({ onRoomsCreated }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Building dropdown state
  const [buildings, setBuildings] = useState([]);
  const [showNewBuilding, setShowNewBuilding] = useState(false);
  const [newBuildingName, setNewBuildingName] = useState('');

  const [manualForm, setManualForm] = useState({
    building: '',
    roomNumber: '',
    roomName: '',
    description: ''
  });

  // Fetch existing buildings on mount
  useEffect(() => {
    fetch('http://localhost:3001/api/buildings')
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          // API may return array of strings or objects
          const list = (data.data || data.buildings || []).map(b =>
            typeof b === 'string' ? b : (b.building || b.name || String(b))
          ).filter(Boolean);
          setBuildings(list);
        }
      })
      .catch(() => {});
  }, []);

  const handleBuildingChange = (e) => {
    const val = e.target.value;
    if (val === '__new__') {
      setShowNewBuilding(true);
      setManualForm(prev => ({ ...prev, building: '' }));
    } else {
      setShowNewBuilding(false);
      setNewBuildingName('');
      setManualForm(prev => ({ ...prev, building: val }));
    }
  };

  const handleNewBuildingConfirm = () => {
    const name = newBuildingName.trim();
    if (!name) return;
    if (!buildings.includes(name)) setBuildings(prev => [...prev, name]);
    setManualForm(prev => ({ ...prev, building: name }));
    setShowNewBuilding(false);
    setNewBuildingName('');
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv')) {
        setFile(selectedFile);
        setError('');
        setResult(null);
      } else {
        setError('Please select a valid CSV file');
        setFile(null);
      }
    }
  };

  const handleUpload = async () => {
    if (!file) { setError('Please select a file first'); return; }
    setUploading(true);
    setError('');
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('csvFile', file);
      const response = await fetch('http://localhost:3001/api/rooms/setup-from-csv', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (data.success) {
        setResult(data);
        setFile(null);
        if (onRoomsCreated) onRoomsCreated();
      } else {
        setError(data.error || 'Room setup failed');
      }
    } catch (err) {
      setError('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!manualForm.building.trim()) {
      setError('Building name is required.');
      return;
    }
    if (!manualForm.roomNumber.trim()) {
      setError('Room number is required.');
      return;
    }

    try {
      const response = await fetch('http://localhost:3001/api/rooms/create', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(manualForm),
      });
      const data = await response.json();
      if (data.success) {
        setSuccess(`Room "${manualForm.roomNumber}" in "${manualForm.building}" created successfully!`);
        setManualForm({ building: '', roomNumber: '', roomName: '', description: '' });
        setShowNewBuilding(false);
        setNewBuildingName('');
        if (onRoomsCreated) onRoomsCreated();
      } else {
        setError(data.error || 'Failed to create room');
      }
    } catch (err) {
      setError('Error: ' + err.message);
    }
  };

  return (
    <div className="room-setup-container">
      {/* ── CSV Upload ─────────────────────────────── */}
      <div className="setup-section">
        <h3><i className="fas fa-door-open" /> Quick Setup: Extract Rooms from CSV</h3>
        <p className="help-text">
          Upload your inventory CSV file to automatically extract and create all unique building-room combinations.
        </p>
        <div className="file-upload-section">
          <div className="file-input-wrapper">
            <input type="file" accept=".csv" onChange={handleFileChange} disabled={uploading} id="room-csv-file" />
            <label htmlFor="room-csv-file" className="file-input-label">
              <i className="fas fa-file-csv" />
              {file ? file.name : 'Choose CSV file...'}
            </label>
          </div>
          <button className="btn-primary" onClick={handleUpload} disabled={!file || uploading}>
            {uploading
              ? <><i className="fas fa-spinner fa-spin" /> Processing...</>
              : <><i className="fas fa-magic" /> Extract &amp; Create Rooms</>}
          </button>
        </div>

        {error && !manualForm.building && (
          <div className="alert alert-error"><i className="fas fa-exclamation-circle" /> {error}</div>
        )}
        {result && (
          <div className="room-results">
            <div className="alert alert-success"><i className="fas fa-check-circle" /> {result.message}</div>
            <div className="result-stats">
              <div className="stat-item success"><i className="fas fa-plus-circle" /><strong>{result.created}</strong> rooms created</div>
              <div className="stat-item info"><i className="fas fa-check-circle" /><strong>{result.skipped}</strong> already existed</div>
              <div className="stat-item"><i className="fas fa-door-open" /><strong>{result.total}</strong> total unique rooms</div>
            </div>
            {result.rooms?.length > 0 && (
              <div className="created-rooms-list">
                <h4><i className="fas fa-list" /> Created Rooms:</h4>
                <div className="room-tags-list">
                  {result.rooms.map((room, idx) => (
                    <div key={idx} className="room-item-card">
                      <strong>{room.roomNumber}</strong>
                      <small>{room.building}</small>
                      <span className="room-id">ID: {room.id}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="divider"><span>OR</span></div>

      {/* ── Manual Room Creation ───────────────────── */}
      <div className="setup-section">
        <h3><i className="fas fa-plus-circle" /> Manual Room Creation</h3>
        <p className="help-text">Create a single room manually by entering the details below.</p>

        <form onSubmit={handleManualSubmit} className="manual-room-form">
          <div className="form-row">

            {/* Building — dropdown + optional new building input */}
            <div className="form-group">
              <label>Building Name <span className="req">*</span></label>
              <select
                value={showNewBuilding ? '__new__' : manualForm.building}
                onChange={handleBuildingChange}
                required={!showNewBuilding}
                style={{ width: '100%' }}
              >
                <option value="">-- Select Building --</option>
                {buildings.map((b, i) => (
                  <option key={i} value={b}>{b}</option>
                ))}
                <option value="__new__">➕ Add new building...</option>
              </select>

              {showNewBuilding && (
                <div className="other-input-row" style={{ marginTop: 8 }}>
                  <input
                    type="text"
                    value={newBuildingName}
                    onChange={e => setNewBuildingName(e.target.value)}
                    placeholder="Enter new building name"
                    autoFocus
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleNewBuildingConfirm())}
                  />
                  <button type="button" className="btn-save-inline" onClick={handleNewBuildingConfirm}>
                    <i className="fas fa-check" /> Add
                  </button>
                  <button type="button" className="btn-cancel-inline" onClick={() => {
                    setShowNewBuilding(false);
                    setNewBuildingName('');
                  }}>
                    <i className="fas fa-times" />
                  </button>
                </div>
              )}

              {/* Show selected building name when a new one was just added */}
              {!showNewBuilding && manualForm.building && !buildings.slice(0, -1).includes(manualForm.building) && (
                <small style={{ color: '#2a9d8f', marginTop: 4, display: 'block' }}>
                  <i className="fas fa-check-circle" /> New building: <strong>{manualForm.building}</strong>
                </small>
              )}
            </div>

            {/* Room Number — required */}
            <div className="form-group">
              <label>Room Number <span className="req">*</span></label>
              <input
                type="text"
                value={manualForm.roomNumber}
                onChange={e => setManualForm(prev => ({ ...prev, roomNumber: e.target.value }))}
                placeholder="e.g., S-102"
                required
              />
              {manualForm.roomNumber.trim() === '' && (
                <small style={{ color: '#e76f51', marginTop: 4, display: 'block' }}>
                  Room number is required to create a room.
                </small>
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Room Name <span style={{ color: '#999', fontWeight: 400 }}>(Optional)</span></label>
            <input
              type="text"
              value={manualForm.roomName}
              onChange={e => setManualForm(prev => ({ ...prev, roomName: e.target.value }))}
              placeholder="e.g., Computer Lab or leave empty for auto-generated"
            />
          </div>

          <div className="form-group">
            <label>Description <span style={{ color: '#999', fontWeight: 400 }}>(Optional)</span></label>
            <textarea
              value={manualForm.description}
              onChange={e => setManualForm(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Room description or notes..."
              rows="3"
            />
          </div>

          {error && (
            <div className="alert alert-error"><i className="fas fa-exclamation-circle" /> {error}</div>
          )}
          {success && (
            <div className="alert alert-success"><i className="fas fa-check-circle" /> {success}</div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={!manualForm.building.trim() || !manualForm.roomNumber.trim()}
          >
            <i className="fas fa-save" /> Create Room
          </button>
        </form>
      </div>
    </div>
  );
}
