import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { API_BASE_URL } from "../utils/constants";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, username, role, name, rooms, token }
  const [loading, setLoading] = useState(true);

  // Restore session from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("auth");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed?.username && parsed?.token) {
          setUser(parsed);
        } else {
          localStorage.removeItem("auth");
        }
      } catch (_) {
        localStorage.removeItem("auth");
      }
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Login failed");
    }

    const data = await res.json();
    
    if (!data.success || !data.token) {
      throw new Error("Invalid response from server");
    }

    const auth = {
      ...data.user,
      token: data.token,
    };
    
    setUser(auth);
    localStorage.setItem("auth", JSON.stringify(auth));
    return auth;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem("auth");
    // Redirect to home page after logout
    window.location.href = '/';
  }, []);

  // Update user data in context + localStorage (e.g. after profile edit)
  const updateUser = useCallback((updates) => {
    setUser(prev => {
      const updated = { ...prev, ...updates };
      localStorage.setItem("auth", JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Helper to get auth headers for API calls
  const getAuthHeaders = useCallback(() => {
    if (user?.token) {
      return {
        'Authorization': `Bearer ${user.token}`,
        'Content-Type': 'application/json',
      };
    }
    return { 'Content-Type': 'application/json' };
  }, [user]);

  const value = { user, login, logout, updateUser, getAuthHeaders, loading };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
