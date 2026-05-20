import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "../../styles/Login.css";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (location.state?.username) setUsername(location.state.username);
  }, [location.state]);

  async function handleSubmit(e) {
    e.preventDefault();
    console.log("Form submitted with username:", username);
    setError("");
    if (!username.trim()) {
      setError("Username is required");
      return;
    }
    try {
      setLoading(true);
      console.log("Calling login function...");
      const userData = await login(username.trim());
      console.log("Login successful, user data:", userData);
      
      // Redirect based on role
      if (userData.role === 'admin') {
        console.log("Redirecting to /admin");
        navigate("/admin");
      } else {
        console.log("Redirecting to /home");
        navigate("/home");
      }
    } catch (err) {
      console.error("Login error caught:", err);
      setError(err.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <h2>SCIS Inventory Login</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username / Email</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username (admin, user1, user2)"
            />
          </div>
          {error && <div className="alert-error" style={{ marginBottom: 10 }}>{error}</div>}
          <button type="submit" className="login-button" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}
