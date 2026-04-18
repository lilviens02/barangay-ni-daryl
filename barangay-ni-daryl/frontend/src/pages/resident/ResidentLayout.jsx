import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LayoutDashboard, FileText, PlusCircle, MessageCircle, UserRound, Settings, LogOut } from "lucide-react";
import "./Resident.css";

export default function ResidentLayout() {
  const navigate = useNavigate();
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div className="resident-shell">
      <aside className="resident-sidebar">
        <div className="resident-brand">Barangay E-Docs</div>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/resident/dashboard"><LayoutDashboard size={16}/> Dashboard</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/resident/profile"><UserRound size={16}/> My Profile</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/resident/requests"><FileText size={16}/> My Requests</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/resident/request"><PlusCircle size={16}/> Submit Request</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/resident/messages"><MessageCircle size={16}/> Messages</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/resident/settings"><Settings size={16}/> Settings</NavLink>
        <button onClick={logout} className="btn logout-btn"><LogOut size={16}/> Logout</button>
      </aside>
      <main className="resident-content">
        <Outlet />
      </main>
    </div>
  );
}
