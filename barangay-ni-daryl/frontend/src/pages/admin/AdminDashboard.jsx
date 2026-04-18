import React, { useState } from "react";
import { createStaff } from "../../api/staffApi";

export default function AdminDashboard() {
  const [form, setForm] = useState({ fullname: "", email: "", gender: "", birthdate: "" });
  const [tempPassword, setTempPassword] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      const data = await createStaff(form);
      setTempPassword(data.tempPassword || "");
      alert("Staff account created successfully");
      setForm({ fullname: "", email: "", gender: "", birthdate: "" });
    } catch (error) {
      alert(error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div><h1>Admin Dashboard</h1><p>Quick overview and staff account creation.</p></div>
      </div>

      <div className="grid-3" style={{marginBottom:18}}>
        {[
          ["User Management", "Manage resident and staff accounts."],
          ["Reports", "Track transactions and audit logs."],
          ["Settings", "Configure barangay information."]
        ].map(([title, desc]) => (
          <div key={title} className="card" style={{padding:22}}>
            <h3 style={{marginBottom:8}}>{title}</h3>
            <p style={{color:"var(--muted)"}}>{desc}</p>
          </div>
        ))}
      </div>

      <div className="card" style={{padding:24}}>
        <h2 style={{marginBottom:10}}>Create Staff Account</h2>
        <p style={{color:"var(--muted)",marginBottom:14}}>Creates an approved staff account with a temporary password.</p>
        <form onSubmit={submit} className="grid-3">
          <input placeholder="Full name" value={form.fullname} onChange={(e) => setForm({ ...form, fullname: e.target.value })} />
          <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
            <option value="">Gender</option>
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </select>
          <input type="date" value={form.birthdate} onChange={(e) => setForm({ ...form, birthdate: e.target.value })} />
          <div style={{gridColumn:"1 / -1"}}>
            <button className="btn btn-primary" type="submit">Create Staff</button>
          </div>
        </form>
        {tempPassword && <div className="card" style={{marginTop:14,padding:14,background:"#eff6ff"}}><strong>Temporary Password:</strong> {tempPassword}</div>}
      </div>
    </div>
  );
}
