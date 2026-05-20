import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { InventoryProvider } from "./context/InventoryContext";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import HomePage from "./pages/HomePage";
import AdminLogin from "./components/auth/AdminLogin";
import UserLogin from "./components/auth/UserLogin";
import AdminPage from "./pages/AdminPage";
import UserDashboard from "./pages/UserDashboard";
import SearchPage from "./pages/SearchPage";
import AssetRegistrationPage from "./pages/AssetRegistrationPage";
import StockUpdatePage from "./pages/StockUpdatePage";
import RequestCreatePage from "./pages/RequestCreatePage";
import UserRequestsDashboardPage from "./pages/UserRequestsDashboardPage";
import AdminMainRequestsPage from "./pages/AdminMainRequestsPage";
import AdminDepartmentRequestsPage from "./pages/AdminDepartmentRequestsPage";
import DepartmentReviewPage from "./pages/DepartmentReviewPage";
import "./styles/App.css";
import "./styles/Dashboard.css";
import "./styles/Table.css";
import "./styles/HomePage.css";
import "./styles/Navbar.css";
import "./styles/UserDashboard.css";
import "./styles/RequestManagement.css";

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <InventoryProvider>
          {/* Toast Notification Container */}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 5000,
              style: {
                background: '#fff',
                color: '#333',
                fontSize: '14px',
                fontWeight: '500',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              },
              success: {
                iconTheme: {
                  primary: '#10b981',
                  secondary: '#fff',
                },
              },
              error: {
                iconTheme: {
                  primary: '#ef4444',
                  secondary: '#fff',
                },
              },
            }}
          />
          
        <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/admin-login" element={<AdminLogin />} />
            <Route path="/user-login" element={<UserLogin />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/home"
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <UserDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/user-dashboard"
              element={
                <ProtectedRoute allowedRoles={["user"]}>
                  <UserDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/search"
              element={<SearchPage />}
            />
            <Route
              path="/register"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AssetRegistrationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/stock-update"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <StockUpdatePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/requests/create"
              element={
                <ProtectedRoute allowedRoles={["admin", "user"]}>
                  <RequestCreatePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/user-requests"
              element={
                <ProtectedRoute allowedRoles={["admin", "user"]}>
                  <UserRequestsDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/admin-main"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminMainRequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/admin-department"
              element={
                <ProtectedRoute allowedRoles={["admin", "dept_admin"]}>
                  <AdminDepartmentRequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/department-reviews"
              element={
                <ProtectedRoute allowedRoles={["admin", "dept_admin"]}>
                  <DepartmentReviewPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </InventoryProvider>
      </AuthProvider>
    </Router>
  );
}
