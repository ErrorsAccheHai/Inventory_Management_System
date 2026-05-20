import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "../../styles/Login.css";

export default function UserLogin() {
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
      
      // Redirect based on role
      if (userData.role === 'admin') {
        navigate("/admin");
      } else if (userData.role === 'dept_admin') {
        navigate("/dashboard/department-reviews");
      } else {
        navigate("/home");
      }
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <div className="login-card user-login-card">
        <div className="login-header">
          <img src="/logo.png" alt="Logo" className="login-logo" />
          <h2>User Login</h2>
          <p className="login-subtitle">SCIS Inventory Management System</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., apcs@uohyd.ac.in"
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
                placeholder="Default: scis@2022"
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
          <button type="submit" className="login-button user-button" disabled={loading}>
            {loading ? "Logging in..." : "User Login"}
          </button>
        </form>

        <div className="login-footer">
          <p>Are you an admin? <a href="/admin-login">Admin Login</a></p>
          <p><a href="/">Back to Home</a></p>
        </div>
      </div>
    </div>
  );
}
