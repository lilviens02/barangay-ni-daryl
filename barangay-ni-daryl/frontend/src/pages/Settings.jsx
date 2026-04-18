import React from "react";
import { Navigate } from "react-router-dom";
import ResidentSettings from "./resident/ResidentSettings.jsx";

export default function Settings() {
  let user = null;
  try { user = JSON.parse(localStorage.getItem("user")); } catch {}
  const role = String(user?.role || "").toLowerCase();

  if (role === "resident") return <ResidentSettings />;
  if (role === "staff") return <Navigate to="/staff/profile" replace />;
  if (role === "superadmin") return <Navigate to="/admin/settings" replace />;
  return <Navigate to="/login" replace />;
}
