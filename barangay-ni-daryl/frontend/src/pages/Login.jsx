import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState("resident");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await fetch("http://localhost:5000/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, role })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Login failed");

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      const mustChange = Boolean(data.user?.mustChangePassword);
      const userRole = String(data.user?.role || "").toLowerCase();

      if (mustChange) {
        navigate("/changepassword");
        return;
      }
      if (userRole === "resident") navigate("/resident/dashboard");
      else if (userRole === "staff") navigate("/staff/dashboard");
      else navigate("/admin");
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="page-with-navbar auth-shell">
        <section className="auth-left">
          <div style={{maxWidth:520}}>
            <span className="badge" style={{background:"rgba(255,255,255,.12)",color:"#fff",marginBottom:16}}>Secure Login</span>
            <h1 style={{fontSize:42,lineHeight:1.05,marginBottom:12}}>Barangay Portal</h1>
            <p style={{fontSize:18,opacity:.92}}>Secure, fast, and unified access to community e-services for residents and officials.</p>
            <div style={{display:"grid",gap:10,marginTop:24}}>
              {["Secure Access","Fast Processing","Community First"].map((item) => (
                <div key={item} className="card" style={{padding:14,background:"rgba(255,255,255,.92)"}}>{item}</div>
              ))}
            </div>
          </div>
        </section>

        <section className="auth-right">
          <form className="auth-card card" onSubmit={submit} style={{padding:28}}>
            <h1>Welcome back</h1>
            <p className="auth-note">Login as resident, staff, or super admin.</p>

            <div className="dashboard-grid" style={{gap:12}}>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="resident">Resident</option>
                <option value="staff">Barangay Staff</option>
                <option value="superadmin">Super Admin</option>
              </select>
              <input type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <div style={{position:"relative"}}>
                <input type={showPassword ? "text" : "password"} placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                <button type="button" className="btn btn-secondary" onClick={() => setShowPassword((v) => !v)} style={{position:"absolute",right:8,top:8,padding:"8px 10px"}}>{showPassword ? "Hide" : "Show"}</button>
              </div>
              <button className="btn btn-primary" disabled={loading}>{loading ? "Signing in..." : "Sign In →"}</button>
              <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
                <Link to="/register">Resident Registration</Link>
                <Link to="/staff-register">Staff Registration</Link>
              </div>
            </div>
          </form>
        </section>
      </main>
      <Footer />
    </>
  );
}
