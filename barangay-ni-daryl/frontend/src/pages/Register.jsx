import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstname: "",
    middlename: "",
    lastname: "",
    gender: "",
    birthdate: "",
    contact: "",
    address: "",
    email: "",
    password: "",
    confirmPassword: ""
  });
  const [validId, setValidId] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) return alert("Passwords do not match");
    if (!validId) return alert("Valid ID is required");

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => { if (k !== "confirmPassword") fd.append(k, v); });
    fd.append("validId", validId);

    try {
      setLoading(true);
      const res = await fetch("http://localhost:5000/api/register", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Registration failed");
      alert(data.message || "Registered");
      navigate("/login");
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
          <div style={{maxWidth:480}}>
            <h1 style={{fontSize:36,marginBottom:12}}>Resident Registration</h1>
            <p style={{opacity:.92}}>Create your official digital resident account to request barangay documents online.</p>
            <div style={{display:"grid",gap:10,marginTop:24}}>
              {["GDPR Data Privacy","Quick Verification","Community Support"].map((item) => (
                <div key={item} className="card" style={{padding:14,background:"rgba(255,255,255,.92)"}}>{item}</div>
              ))}
            </div>
          </div>
        </section>

        <section className="auth-right" style={{alignItems:"flex-start"}}>
          <form className="auth-card card" onSubmit={submit} style={{padding:28}}>
            <h1>Create Account</h1>
            <p className="auth-note">Resident-only registration with valid ID upload.</p>
            <div className="dashboard-grid" style={{gap:12}}>
              <div className="grid-3">
                <input placeholder="First name" value={form.firstname} onChange={(e) => setForm({ ...form, firstname: e.target.value })} />
                <input placeholder="Middle name" value={form.middlename} onChange={(e) => setForm({ ...form, middlename: e.target.value })} />
                <input placeholder="Last name" value={form.lastname} onChange={(e) => setForm({ ...form, lastname: e.target.value })} />
              </div>
              <div className="grid-3">
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="">Gender</option>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
                <input type="date" value={form.birthdate} onChange={(e) => setForm({ ...form, birthdate: e.target.value })} />
                <input placeholder="Contact number" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
              </div>
              <textarea rows="3" placeholder="Complete address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <input type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <input type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <input type="password" placeholder="Confirm password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
              <div className="card" style={{padding:16,borderStyle:"dashed"}}>
                <p style={{marginBottom:8,fontWeight:700}}>Upload Valid ID (JPG, PNG, PDF)</p>
                <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setValidId(e.target.files?.[0] || null)} />
                {validId && <div style={{marginTop:8,color:"var(--success)"}}>{validId.name}</div>}
              </div>
              <button className="btn btn-primary" disabled={loading}>{loading ? "Submitting..." : "Submit Registration"}</button>
              <Link to="/login">Already have an account? Sign in</Link>
            </div>
          </form>
        </section>
      </main>
      <Footer />
    </>
  );
}
