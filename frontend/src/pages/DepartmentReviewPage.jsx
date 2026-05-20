import React from "react";
import Navbar from "../components/common/Navbar";
import ReviewCenter from "../components/admin/ReviewCenter";

export default function DepartmentReviewPage() {
  return (
    <div className="container">
      <Navbar />
      <main className="main-content">
        <div className="admin-console-hero">
          <h2><i className="fas fa-screwdriver-wrench" /> Department Review Console</h2>
          <p>Resolve only the issues and requests routed to your department category.</p>
        </div>
        <ReviewCenter />
      </main>
    </div>
  );
}
