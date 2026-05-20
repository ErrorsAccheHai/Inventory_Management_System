import React from "react";
import "../../styles/HomePage.css";
import Navbar from "../common/Navbar";

export default function MainLayout({ children, onSearchChange }) {
  return (
    <div className="container">
      <Navbar />
      <main className="main-content">{children}</main>
      <footer className="footer">
        <p>© 2026 University of Hyderabad - SCIS Inventory Management System</p>
      </footer>
    </div>
  );
}
