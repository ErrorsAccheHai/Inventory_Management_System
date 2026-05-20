import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom";
import { useAuth } from "../../context/AuthContext";
import toast from "react-hot-toast";
import "../../styles/UserProfile.css";

const API_BASE_URL = "http://localhost:3001/api";

function getAuthHeaders() {
  const authData = localStorage.getItem("auth");
  if (authData) {
    try {
      const parsed = JSON.parse(authData);
      if (parsed?.token) {
        return {
          Authorization: `Bearer ${parsed.token}`,
          "Content-Type": "application/json",
        };
      }
    } catch (_) {}
  }
  return { "Content-Type": "application/json" };
}

export default function UserProfile({ onClose, isModal = false }) {
  const { user, updateUser } = useAuth();
  const [activeSection, setActiveSection] = useState("profile"); // "profile" | "password"
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);

  // Fresh profile data fetched from API
  const [profile, setProfile] = useState(null);

  const [formData, setFormData] = useState({
    AdminName: "",
    Email: "",
    MobileNumber: "",
  });

  // Password change state
  const [pwForm, setPwForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwLoading, setPwLoading] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Fetch fresh profile from API every time the modal opens
  useEffect(() => {
    fetchProfile();
  }, []);

  // Blur background when shown as modal
  useEffect(() => {
    if (isModal) {
      document.body.classList.add("modal-open");
    }
    return () => document.body.classList.remove("modal-open");
  }, [isModal]);

  const fetchProfile = async () => {
    setFetchLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/profile`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const p = data.user;
        setProfile(p);
        setFormData({
          AdminName: p.AdminName || "",
          Email: p.Email || "",
          MobileNumber: p.MobileNumber || "",
        });
      } else {
        setProfile(user);
        setFormData({
          AdminName: user?.AdminName || user?.name || "",
          Email: user?.Email || "",
          MobileNumber: user?.MobileNumber || "",
        });
      }
    } catch {
      setProfile(user);
      setFormData({
        AdminName: user?.AdminName || user?.name || "",
        Email: user?.Email || "",
        MobileNumber: user?.MobileNumber || "",
      });
    } finally {
      setFetchLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/profile`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          AdminName: formData.AdminName,
          Email: formData.Email,
          MobileNumber: formData.MobileNumber,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Profile updated successfully");
        setIsEditing(false);
        updateUser({
          AdminName: formData.AdminName,
          Email: formData.Email,
          MobileNumber: formData.MobileNumber,
          name: formData.AdminName,
        });
        setProfile((prev) => ({
          ...prev,
          AdminName: formData.AdminName,
          Email: formData.Email,
          MobileNumber: formData.MobileNumber,
        }));
      } else {
        toast.error(data.error || "Failed to update profile");
      }
    } catch (error) {
      toast.error("Error updating profile: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!pwForm.oldPassword || !pwForm.newPassword || !pwForm.confirmPassword) {
      toast.error("All password fields are required");
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (pwForm.newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (pwForm.newPassword === pwForm.oldPassword) {
      toast.error("New password must be different from the current password");
      return;
    }

    setPwLoading(true);
    try {
      const username =
        profile?.UserName || user?.username || user?.UserName;
      const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          oldPassword: pwForm.oldPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Password changed successfully");
        setPwForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
        setShowOld(false);
        setShowNew(false);
        setShowConfirm(false);
      } else {
        toast.error(data.error || "Failed to change password");
      }
    } catch (error) {
      toast.error("Error: " + error.message);
    } finally {
      setPwLoading(false);
    }
  };

  const getRoleDisplay = (role) => {
    const roleMap = {
      admin: "System Administrator",
      dept_admin: "Department Administrator",
      user: "Standard User",
    };
    return roleMap[(role || "").toLowerCase()] || role;
  };

  const display = profile || user;

  // ── Password strength indicator ──────────────────────────
  const getPasswordStrength = (pw) => {
    if (!pw) return null;
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { label: "Weak", color: "#ef4444", width: "25%" };
    if (score === 2) return { label: "Fair", color: "#f59e0b", width: "50%" };
    if (score === 3) return { label: "Good", color: "#3b82f6", width: "75%" };
    return { label: "Strong", color: "#10b981", width: "100%" };
  };

  const pwStrength = getPasswordStrength(pwForm.newPassword);

  // ── Profile section content ───────────────────────────────
  const profileContent = (
    <>
      {/* Section tabs */}
      <div className="profile-section-tabs">
        <button
          className={`profile-tab-btn ${activeSection === "profile" ? "active" : ""}`}
          onClick={() => { setActiveSection("profile"); setIsEditing(false); }}
        >
          <i className="fas fa-user" /> Profile Info
        </button>
        <button
          className={`profile-tab-btn ${activeSection === "password" ? "active" : ""}`}
          onClick={() => setActiveSection("password")}
        >
          <i className="fas fa-lock" /> Change Password
        </button>
      </div>

      {fetchLoading ? (
        <div style={{ padding: "30px", textAlign: "center", color: "var(--muted-color)" }}>
          <i className="fas fa-spinner fa-spin" /> Loading profile...
        </div>
      ) : activeSection === "profile" ? (
        /* ── PROFILE INFO ── */
        isEditing ? (
          <form onSubmit={handleSubmit} className="profile-form">
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                name="AdminName"
                value={formData.AdminName}
                onChange={handleChange}
                placeholder="Enter full name"
              />
            </div>
            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                name="Email"
                value={formData.Email}
                onChange={handleChange}
                placeholder="Enter email address"
              />
            </div>
            <div className="form-group">
              <label>Contact Number</label>
              <input
                type="tel"
                name="MobileNumber"
                value={formData.MobileNumber}
                onChange={handleChange}
                placeholder="Enter contact number"
              />
            </div>
            <div className="form-group">
              <label>Assigned Rooms (Read-only)</label>
              <input
                type="text"
                value={display?.Rooms || user?.rooms || ""}
                readOnly
                disabled
                className="read-only"
                placeholder="No rooms assigned"
              />
              <small>Contact admin to change room assignments</small>
            </div>
            <div className="form-actions">
              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="profile-view">
            <div className="profile-section">
              <h3>Personal Information</h3>
              <div className="profile-item">
                <span className="label">Username:</span>
                <span className="value">
                  {display?.UserName || display?.username || user?.username}
                </span>
              </div>
              <div className="profile-item">
                <span className="label">Full Name:</span>
                <span className="value">
                  {display?.AdminName || display?.name || "Not set"}
                </span>
              </div>
              <div className="profile-item">
                <span className="label">Email:</span>
                <span className="value">
                  {display?.Email || display?.email || "Not set"}
                </span>
              </div>
              <div className="profile-item">
                <span className="label">Contact Number:</span>
                <span className="value">
                  {display?.MobileNumber || display?.mobileNumber || "Not set"}
                </span>
              </div>
            </div>

            <div className="profile-section">
              <h3>Account Information</h3>
              <div className="profile-item">
                <span className="label">Role:</span>
                <span className="value role-badge">
                  {getRoleDisplay(
                    display?.Role || display?.role || user?.role
                  )}
                </span>
              </div>
              <div className="profile-item">
                <span className="label">Assigned Rooms:</span>
                <span className="value">
                  {display?.Rooms || user?.rooms || "No rooms assigned"}
                </span>
              </div>
              <div className="profile-item">
                <span className="label">Registration Date:</span>
                <span className="value">
                  {display?.AdminRegdate
                    ? new Date(display.AdminRegdate).toLocaleDateString()
                    : "N/A"}
                </span>
              </div>
            </div>

            <div className="profile-actions">
              <button onClick={() => setIsEditing(true)} className="btn-primary">
                <i className="fas fa-edit" /> Edit Profile
              </button>
            </div>
          </div>
        )
      ) : (
        /* ── CHANGE PASSWORD ── */
        <div className="password-change-section">
          <div className="pw-info-banner">
            <i className="fas fa-shield-alt" />
            <span>Choose a strong password with at least 8 characters, including uppercase letters, numbers, and symbols.</span>
          </div>

          <form onSubmit={handlePasswordChange} className="profile-form">
            {/* Current password */}
            <div className="form-group">
              <label>Current Password <span style={{ color: "#ef4444" }}>*</span></label>
              <div className="pw-input-wrapper">
                <input
                  type={showOld ? "text" : "password"}
                  value={pwForm.oldPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, oldPassword: e.target.value }))}
                  placeholder="Enter your current password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="pw-toggle-btn"
                  onClick={() => setShowOld((v) => !v)}
                  tabIndex={-1}
                  aria-label={showOld ? "Hide password" : "Show password"}
                >
                  <i className={`fas ${showOld ? "fa-eye-slash" : "fa-eye"}`} />
                </button>
              </div>
            </div>

            {/* New password */}
            <div className="form-group">
              <label>New Password <span style={{ color: "#ef4444" }}>*</span></label>
              <div className="pw-input-wrapper">
                <input
                  type={showNew ? "text" : "password"}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="pw-toggle-btn"
                  onClick={() => setShowNew((v) => !v)}
                  tabIndex={-1}
                  aria-label={showNew ? "Hide password" : "Show password"}
                >
                  <i className={`fas ${showNew ? "fa-eye-slash" : "fa-eye"}`} />
                </button>
              </div>
              {/* Strength bar */}
              {pwStrength && (
                <div className="pw-strength-bar">
                  <div
                    className="pw-strength-fill"
                    style={{ width: pwStrength.width, background: pwStrength.color }}
                  />
                  <span className="pw-strength-label" style={{ color: pwStrength.color }}>
                    {pwStrength.label}
                  </span>
                </div>
              )}
            </div>

            {/* Confirm new password */}
            <div className="form-group">
              <label>Confirm New Password <span style={{ color: "#ef4444" }}>*</span></label>
              <div className="pw-input-wrapper">
                <input
                  type={showConfirm ? "text" : "password"}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="pw-toggle-btn"
                  onClick={() => setShowConfirm((v) => !v)}
                  tabIndex={-1}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  <i className={`fas ${showConfirm ? "fa-eye-slash" : "fa-eye"}`} />
                </button>
              </div>
              {/* Match indicator */}
              {pwForm.confirmPassword && (
                <small
                  style={{
                    color:
                      pwForm.newPassword === pwForm.confirmPassword
                        ? "#10b981"
                        : "#ef4444",
                    marginTop: 4,
                    display: "block",
                  }}
                >
                  {pwForm.newPassword === pwForm.confirmPassword ? (
                    <><i className="fas fa-check-circle" /> Passwords match</>
                  ) : (
                    <><i className="fas fa-times-circle" /> Passwords do not match</>
                  )}
                </small>
              )}
            </div>

            <div className="form-actions">
              <button type="submit" disabled={pwLoading} className="btn-primary">
                {pwLoading ? (
                  <><i className="fas fa-spinner fa-spin" /> Changing...</>
                ) : (
                  <><i className="fas fa-key" /> Change Password</>
                )}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setPwForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
                  setShowOld(false);
                  setShowNew(false);
                  setShowConfirm(false);
                }}
              >
                <i className="fas fa-redo" /> Clear
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );

  // Modal mode
  if (isModal && onClose) {
    return ReactDOM.createPortal(
      <div className="profile-modal-overlay" onClick={onClose}>
        <div className="profile-modal" onClick={(e) => e.stopPropagation()}>
          <div className="profile-modal-header">
            <h2>
              <i className="fas fa-user-circle" /> User Profile
            </h2>
            <button className="profile-close" onClick={onClose}>
              <i className="fas fa-times" />
            </button>
          </div>
          <div className="profile-modal-body">{profileContent}</div>
        </div>
      </div>,
      document.body
    );
  }

  // Full page mode
  return (
    <div className="userprofile-page-container">
      <div className="profile-header">
        <h2>
          <i className="fas fa-user-circle" /> User Profile
        </h2>
        {onClose && (
          <button className="profile-close" onClick={onClose}>
            <i className="fas fa-times" />
          </button>
        )}
      </div>
      {profileContent}
    </div>
  );
}
