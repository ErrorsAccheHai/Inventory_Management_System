import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../utils/constants";
import "../styles/HomePage.css";

export default function HomePage() {
  const { theme, toggleTheme } = useTheme();
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState({
    totalItems: 0,
    available: 0,
    maintenance: 0,
    totalDepartments: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/statistics`);
        const json = await res.json();
        if (json.success && json.data) {
          setStats({
            totalItems: json.data.totalItems || 0,
            available: json.data.available || 0,
            maintenance:
              json.data.maintenance ??
              ((json.data.notWorking || 0) + (json.data.moved || 0) + (json.data.damaged || 0)),
            totalDepartments: json.data.totalDepartments || 0,
          });
        }
      } catch (error) {
        console.error("Failed to fetch homepage stats:", error);
      }
    };

    fetchStats();
  }, []);

  const getFeatureLink = (path, adminOnly = false) => {
    if (authLoading) return "#";
    if (!user) return adminOnly ? "/admin-login" : "/user-login";
    if (adminOnly && user.role !== "admin") return "/admin-login";
    return path;
  };

  const getStatLink = (type) => {
    if (type === "search") return "/search";

    if (!user) return "/user-login";

    if (type === "analytics") {
      return user.role === "admin" ? "/admin" : "/user-dashboard";
    }

    return "/search";
  };

  const analyticsLink = !user
    ? "/user-login"
    : user.role === "admin"
      ? "/admin"
      : "/user-dashboard";
  
  return (
    <div className="home-page">
      {/* Background Image */}
      <div className="hero-section">
        <div className="hero-overlay"></div>
        <img
          src="/AILAB.jpg"
          alt="University Background"
          className="hero-background"
        />
      </div>

      {/* Navigation Bar */}
      <nav className="home-navbar">
        <div className="navbar-brand">
          <img src="/logo.png" alt="SCIS Logo" className="navbar-logo" />
          <h1>SCIS Inventory</h1>
        </div>
        <ul className="navbar-menu">
          <li>
            <a href="#home" className="nav-item active">
              <i className="fas fa-home"></i> Home
            </a>
          </li>
          <li>
            <a href="#overview" className="nav-item">
              <i className="fas fa-info-circle"></i> Overview
            </a>
          </li>
          <li>
            <a href="#contact" className="nav-item">
              <i className="fas fa-envelope"></i> Contact
            </a>
          </li>
          <li>
            <button onClick={toggleTheme} className="theme-toggle-btn nav-item" title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
              {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
            </button>
          </li>
        </ul>
      </nav>

      {/* Hero Content */}
      <div className="hero-content">
        <h1 className="hero-title">SCIS Inventory Management System</h1>
        <p className="hero-subtitle">
          Manage your university assets efficiently and effectively
        </p>
        <div className="auth-buttons">
          {user ? (
            <Link
              to={user.role === "admin" ? "/admin" : "/home"}
              className="btn btn-dashboard"
            >
              <i className="fas fa-tachometer-alt"></i> Go to Dashboard
            </Link>
          ) : (
            <>
              <Link to="/admin-login" className="btn btn-admin">
                <i className="fas fa-user-shield"></i> Admin Login
              </Link>
              <Link to="/user-login" className="btn btn-user">
                <i className="fas fa-user"></i> User Login
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Overview Section */}
      <section id="overview" className="overview-section">
        <div className="overview-container">
          <h2 className="section-title">System Overview</h2>
          <p className="section-subtitle">
            Comprehensive inventory management for University of Hyderabad - School of Computer & Information Sciences
          </p>

          <div className="stats-container">
            <Link to={getStatLink("search")} className="stat-box feature-link-card" aria-label="View all inventory items">
              <div className="stat-icon">
                <i className="fas fa-boxes"></i>
              </div>
              <div className="stat-content">
                <h3>Total Items</h3>
                <p className="stat-number">{stats.totalItems.toLocaleString()}+</p>
                <span className="stat-desc">Assets tracked</span>
              </div>
            </Link>

            <Link to={getStatLink("search")} className="stat-box feature-link-card" aria-label="View active items in search">
              <div className="stat-icon">
                <i className="fas fa-check-circle"></i>
              </div>
              <div className="stat-content">
                <h3>Active Items</h3>
                <p className="stat-number">{stats.available.toLocaleString()}+</p>
                <span className="stat-desc">In use</span>
              </div>
            </Link>

            <Link to={getStatLink("search")} className="stat-box feature-link-card" aria-label="View maintenance-related items">
              <div className="stat-icon">
                <i className="fas fa-exclamation-circle"></i>
              </div>
              <div className="stat-content">
                <h3>Maintenance</h3>
                <p className="stat-number">{stats.maintenance.toLocaleString()}+</p>
                <span className="stat-desc">Under maintenance</span>
              </div>
            </Link>

            <Link to={getStatLink("analytics")} className="stat-box feature-link-card" aria-label="Open analytics overview">
              <div className="stat-icon">
                <i className="fas fa-users"></i>
              </div>
              <div className="stat-content">
                <h3>Departments</h3>
                <p className="stat-number">{stats.totalDepartments.toLocaleString()}</p>
                <span className="stat-desc">Tracked</span>
              </div>
            </Link>
          </div>

          <div className="features-container">
            <Link to="/search" className="feature-card feature-link-card" aria-label="Open Quick Search">
              <div className="feature-icon">
                <i className="fas fa-search"></i>
              </div>
              <h3>Quick Search</h3>
              <p>Easily search and locate any asset in the inventory system with advanced filters</p>
            </Link>

            <Link to={getFeatureLink("/register", true)} className="feature-card feature-link-card" aria-label="Open Asset Registration">
              <div className="feature-icon">
                <i className="fas fa-plus-circle"></i>
              </div>
              <h3>Asset Registration</h3>
              <p>Register new assets into the system with detailed information and specifications</p>
            </Link>

            <Link to={getFeatureLink("/stock-update", true)} className="feature-card feature-link-card" aria-label="Open Stock Updates">
              <div className="feature-icon">
                <i className="fas fa-sync"></i>
              </div>
              <h3>Stock Updates</h3>
              <p>Keep inventory updated with real-time stock and status changes</p>
            </Link>

            <Link to={analyticsLink} className="feature-card feature-link-card" aria-label="Open Analytics Dashboard">
              <div className="feature-icon">
                <i className="fas fa-chart-bar"></i>
              </div>
              <h3>Analytics</h3>
              <p>View comprehensive reports and analytics on inventory status and trends</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="home-footer">
        <p>© 2025 University of Hyderabad - SCIS | Inventory Management System</p>
        <p>For support, contact: inventory@uohyd.ac.in</p>
      </footer>
    </div>
  );
}
