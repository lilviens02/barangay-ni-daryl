import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function StaffRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullname: "", email: "", password: "", confirmPassword: "", gender: "", birthdate: "" });
  const [staffId, setStaffId] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) return alert("Passwords mismatch");
    if (!staffId) return alert("Staff ID required");
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => { if (k !== "confirmPassword") fd.append(k, v); });
    fd.append("staffId", staffId);
    const res = await fetch("http://localhost:5000/api/register/staff", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      alert(data.message || "Submitted");
      navigate("/login");
    } else {
      alert(data.message || "Registration failed");
    }
  };

  return (
    <div className="page" style={{display:"grid",placeItems:"center"}}>
      <form className="card" onSubmit={submit} style={{width:"min(620px,100%)",padding:28,display:"grid",gap:12}}>
        <h1>Staff Registration</h1>
        <p style={{color:"var(--muted)"}}>FR14: Staff-only registration with ID verification.</p>
        <div className="grid-3">
          <input placeholder="Full name" value={form.fullname} onChange={(e) => setForm({ ...form, fullname: e.target.value })} />
          <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option value="">Gender</option><option>Male</option><option>Female</option><option>Other</option></select>
        </div>
        <input type="date" value={form.birthdate} onChange={(e) => setForm({ ...form, birthdate: e.target.value })} />
        <input type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <input type="password" placeholder="Confirm password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
        <div className="card" style={{padding:16,borderStyle:"dashed"}}>
          <strong>Upload Barangay Staff ID</strong>
          <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setStaffId(e.target.files?.[0] || null)} />
        </div>
        <button className="btn btn-primary">Submit for Approval</button>
      </form>
    </div>
  );
}
