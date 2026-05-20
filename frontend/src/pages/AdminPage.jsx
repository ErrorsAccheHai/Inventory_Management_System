import React from "react";
import MainLayout from "../components/layouts/MainLayout";
import AdminDashboard from "../components/admin/AdminDashboard";

export default function AdminPage() {
  return (
    <MainLayout>
      <AdminDashboard />
    </MainLayout>
  );
}
