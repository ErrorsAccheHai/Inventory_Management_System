import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "../../styles/Login.css";

export default function AdminLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (location.state?.username) setUsername(location.state.username);
  }, [location.state]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    
    if (!username.trim()) {
      setError("Username is required");
      return;
    }
    
    if (!password) {
      setError("Password is required");
      return;
    }
    
    try {
      setLoading(true);
      const userData = await login(username.trim(), password);
      
      // Only dedicated system admin can access admin portal
      if (userData.role === 'admin') {
        navigate("/admin");
      } else {
        setError('Only username "admin" can access Admin Login. Please use User Login.');
      }
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <div className="login-card admin-login-card">
        <div className="login-header">
          <img src="/logo.png" alt="Logo" className="login-logo" />
          <h2>Admin Login</h2>
          <p className="login-subtitle">SCIS Inventory Management System</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Admin Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., admin"
              autoFocus
            />
          </div>
          
          <div className="form-group">
            <label>Password</label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
              >
                <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
              </button>
            </div>
          </div>
          
          {error && <div className="alert-error" style={{ marginBottom: 10 }}>{error}</div>}
          <button type="submit" className="login-button admin-button" disabled={loading}>
            {loading ? "Logging in..." : "Admin Login"}
          </button>
        </form>

        <div className="login-footer">
          <p>Don't have admin access? <a href="/">Go back home</a></p>
        </div>
      </div>
    </div>
  );
}
