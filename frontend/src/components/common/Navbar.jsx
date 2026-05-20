import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import UserProfile from "./UserProfile";
import ClassificationManager from "../admin/ClassificationManager";
import "../../styles/Navbar.css";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [profileOpen, setProfileOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [classificationManagerOpen, setClassificationManagerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const profileRef = useRef(null);

  // Close profile menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isAdmin = user?.role === "admin" || user?.username?.toLowerCase() === "admin";
  const isLoggedIn = !!user;

  const handleLogout = () => {
    logout();
    setProfileOpen(false);
    navigate("/");
  };

  const handleNavClick = () => {
    setMobileMenuOpen(false);
  };

  const getInitials = () => {
    const name = user?.username || "U";
    return name.substring(0, 2).toUpperCase();
  };

  return (
    <nav className="modern-navbar">
      <div className="navbar-container">
        {/* Left: Logo & Brand */}
        <Link to="/" className="navbar-brand">
          <div className="navbar-logo-wrapper">
            <i className="fas fa-boxes"></i>
          </div>
          <div className="navbar-branding">
            <h1>SCIS Inventory</h1>
            <p>Management System</p>
          </div>
        </Link>

        {/* Mobile menu toggle */}
        <button 
          className="mobile-menu-toggle"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>


        {/* Right: Actions & Profile */}
        <div className="navbar-actions">

          {/* User Profile or Login */}
          {isLoggedIn ? (
            <div className="profile-container" ref={profileRef}>
              <button
                className="profile-btn"
                onClick={() => setProfileOpen(!profileOpen)}
                title={user?.username}
              >
                <div className="profile-avatar">{getInitials()}</div>
                <div className="profile-info">
                  <span className="profile-name">{user?.username}</span>
                  <span className="profile-role">{isAdmin ? "Admin" : "User"}</span>
                </div>
                <i className={`fas fa-chevron-down ${profileOpen ? "active" : ""}`}></i>
              </button>

              {/* Profile Dropdown Menu */}
              {profileOpen && (
                <div className="profile-dropdown">
                  <div className="dropdown-header">
                    <div className="dropdown-avatar">{getInitials()}</div>
                    <div className="dropdown-user-info">
                      <p className="dropdown-username">{user?.username}</p>
                      <p className="dropdown-role">{isAdmin ? "System Administrator" : "User"}</p>
                    </div>
                  </div>

                  <div className="dropdown-divider"></div>

                  <div className="dropdown-section">
                    {!isAdmin && user?.rooms && (
                      <div className="dropdown-rooms">
                        <p className="dropdown-label">Assigned Rooms</p>
                        <div className="rooms-list">
                          {user.rooms.split(",").map((room, idx) => (
                            <span key={idx} className="room-badge">
                              {room.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="dropdown-divider"></div>

                  {/* Dark Mode Toggle Row */}
                  <div className="dropdown-item dropdown-theme-row">
                    <i className={`fas ${theme === "dark" ? "fa-sun" : "fa-moon"}`}></i>
                    <span style={{ flex: 1 }}>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                    <button
                      className="theme-toggle-switch"
                      onClick={toggleTheme}
                      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                      aria-label="Toggle theme"
                    >
                      <span className={`toggle-track ${theme === "dark" ? "on" : "off"}`}>
                        <span className="toggle-thumb"></span>
                      </span>
                    </button>
                  </div>

                  {/* Manage Classifications — admin only */}
                  {isAdmin && (
                    <>
                      <div className="dropdown-divider"></div>
                      <button
                        className="dropdown-item classifications-btn"
                        onClick={() => {
                          setClassificationManagerOpen(true);
                          setProfileOpen(false);
                        }}
                      >
                        <i className="fas fa-cogs"></i>
                        Manage Classifications
                      </button>
                    </>
                  )}

                  <div className="dropdown-divider"></div>

                  <button
                    className="dropdown-item profile-link-btn"
                    onClick={() => {
                      setShowProfileModal(true);
                      setProfileOpen(false);
                    }}
                  >
                    <i className="fas fa-user-circle"></i>
                    View Profile
                  </button>

                  <div className="dropdown-divider"></div>

                  <button
                    className="dropdown-item logout-btn"
                    onClick={handleLogout}
                  >
                    <i className="fas fa-sign-out-alt"></i>
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-buttons-navbar">
              <Link to="/admin-login" className="btn-login admin-login-btn">
                <i className="fas fa-lock"></i>
                Admin
              </Link>
              <Link to="/user-login" className="btn-login user-login-btn">
                <i className="fas fa-user"></i>
                User
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* User Profile Modal */}
      {showProfileModal && (
        <UserProfile
          onClose={() => setShowProfileModal(false)}
          isModal={true}
        />
      )}

      {/* Classification Manager Modal */}
      {classificationManagerOpen && (
        <ClassificationManager
          isOpen={classificationManagerOpen}
          onClose={() => setClassificationManagerOpen(false)}
          onUpdate={() => {}}
        />
      )}
    </nav>
  );
}
