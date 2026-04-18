import { Navigate, useLocation } from "react-router-dom";

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const location = useLocation();
  let user = null;
  try { user = JSON.parse(localStorage.getItem("user")); } catch {}

  if (!user || !localStorage.getItem("token")) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const role = String(user.role || "").toLowerCase();
  const roles = allowedRoles.map((r) => String(r).toLowerCase());
  if (roles.length && !roles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  if (user.mustChangePassword && location.pathname !== "/changepassword" && location.pathname !== "/force-change-password") {
    return <Navigate to="/changepassword" replace />;
  }

  return children;
}
