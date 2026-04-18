import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./ChangePassword.css";

/* =====================================================
   CHANGE PASSWORD PAGE
   FIXED: aligns with backend response handling
===================================================== */
function ChangePassword() {
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user"));
  } catch {
    user = null;
  }

  const role = String(user?.role || "").toLowerCase();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!newPassword || !confirmPassword) {
      alert("Please fill in all fields");
      return;
    }

    if (newPassword !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    if (newPassword.length < 8 || !/\d/.test(newPassword)) {
      alert("Password must be at least 8 characters and contain a number");
      return;
    }

    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      const res = await fetch("http://localhost:5000/api/change-password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          newPassword
        })
      });

      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (res.ok) {
        if (data.token && data.user) {
          localStorage.setItem("token", data.token);
          localStorage.setItem("user", JSON.stringify(data.user));
        } else {
          try {
            const currentUser = JSON.parse(localStorage.getItem("user"));
            if (currentUser) {
              localStorage.setItem(
                "user",
                JSON.stringify({ ...currentUser, mustChangePassword: false })
              );
            }
          } catch {}
        }

        // FIXED: route user to the correct dashboard after password update
        const nextRoute =
          role === "superadmin"
            ? "/superadmin"
            : role === "staff"
            ? "/staff"
            : "/resident/dashboard";

        navigate(nextRoute);
      } else {
        alert(data.message || "Failed to change password");
      }
    } catch (error) {
      console.error(error);
      alert("Server error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="change-page">
      <div className="change-card">
        <h1>Change Temporary Password</h1>
        <p>You must change your password before using the dashboard.</p>

        <form onSubmit={handleSubmit} className="change-form">
          <input
            type="password"
            placeholder="New Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />

          <input
            type="password"
            placeholder="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />

          <button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save New Password"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default ChangePassword;