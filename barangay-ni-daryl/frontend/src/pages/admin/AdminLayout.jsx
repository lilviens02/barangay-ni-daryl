import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import "../resident/Resident.css";
import { LayoutDashboard, Users, History, Megaphone, Settings, UserRound, LogOut } from "lucide-react";

export default function AdminLayout() {
  const navigate = useNavigate();
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div className="resident-shell" style={{gridTemplateColumns:"var(--sidebar-width) 1fr"}}>
      <aside className="resident-sidebar" style={{background:"var(--admin-side)"}}>
        <div className="resident-brand">Super Admin</div>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/admin"><LayoutDashboard size={16}/> Dashboard</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/admin/users"><Users size={16}/> User Management</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/admin/history"><History size={16}/> Transaction History</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/admin/announcements"><Megaphone size={16}/> Announcements</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/admin/settings"><Settings size={16}/> System Settings</NavLink>
        <NavLink className={({isActive}) => `sidebar-link ${isActive ? "active" : ""}`} to="/admin/profile"><UserRound size={16}/> Personal Profile</NavLink>
        <button className="btn logout-btn" onClick={logout}><LogOut size={16}/> Logout</button>
      </aside>
      <main className="resident-content">
        <Outlet />
      </main>
    </div>
  );
}
