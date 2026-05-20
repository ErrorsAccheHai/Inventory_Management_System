import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
        <p>Restoring your session...</p>
      </div>
    );
  }

  // Not logged in at all → redirect to home
  if (!user) return <Navigate to="/" replace />;

  // Logged in but wrong role → show access denied screen
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const needsAdmin = allowedRoles.includes("admin");
    return (
      <div style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "80vh",
        gap: "16px",
        padding: "40px 20px",
        textAlign: "center",
      }}>
        <div style={{
          width: 80,
          height: 80,
          borderRadius: "50%",
          background: "rgba(239,68,68,0.1)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "2.2rem",
          color: "#ef4444",
        }}>
          <i className="fas fa-lock" />
        </div>
        <h2 style={{ margin: 0, fontSize: "1.6rem", color: "var(--text-color)" }}>
          Access Restricted
        </h2>
        <p style={{ margin: 0, color: "var(--muted-color)", maxWidth: 420, lineHeight: 1.6 }}>
          {needsAdmin
            ? "This section is only accessible to administrators. Please log in with an admin account to continue."
            : "You don't have permission to view this page."}
        </p>
        {needsAdmin && (
          <a
            href="/admin-login"
            style={{
              marginTop: 8,
              padding: "10px 28px",
              background: "linear-gradient(135deg, #2a9d8f, #1e7a72)",
              color: "#fff",
              borderRadius: 8,
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "0.95rem",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <i className="fas fa-user-shield" /> Log in as Admin
          </a>
        )}
        <a
          href="/"
          style={{
            color: "var(--primary)",
            textDecoration: "none",
            fontSize: "0.9rem",
            fontWeight: 600,
          }}
        >
          ← Back to Home
        </a>
      </div>
    );
  }

  return children;
}
