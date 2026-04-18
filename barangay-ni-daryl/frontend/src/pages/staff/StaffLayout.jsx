import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import "../resident/Resident.css";
import { LayoutDashboard, Users, FileCheck2, BarChart3, LogOut, MessageCircle, Shield } from "lucide-react";

export default function StaffLayout() {
  const navigate = useNavigate();
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div className="resident-shell" style={{gridTemplateColumns:"var(--sidebar-width) 1fr"}}>
      <aside className="resident-sidebar" style={{background:"var(--staff-side)"}}>
        <div className="resident-brand">Barangay Staff</div>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/staff/dashboard"><LayoutDashboard size={16}/> Dashboard</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/staff/approvals"><FileCheck2 size={16}/> Resident Approval</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/staff/residents"><Users size={16}/> Residents</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/staff/analytics"><BarChart3 size={16}/> Analytics</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/staff/messages"><MessageCircle size={16}/> Messages</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/staff/profile"><Shield size={16}/> Profile</NavLink>
        <button className="btn logout-btn" onClick={logout}><LogOut size={16}/> Logout</button>
      </aside>
      <main className="resident-content">
        <Outlet />
      </main>
    </div>
  );
}
