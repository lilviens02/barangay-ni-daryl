import React, { useEffect, useState } from "react";

export default function PersonalProfile() {
  const [form, setForm] = useState({ fullname: "", email: "", gender: "", dateOfBirth: "" });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("http://localhost:5000/api/personal-profile", {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
        });
        const data = await res.json();
        setForm({
          fullname: data.FullName || "",
          email: data.Email || "",
          gender: data.Gender || "",
          dateOfBirth: data.DateOfBirth ? String(data.DateOfBirth).slice(0,10) : ""
        });
      } catch {}
    })();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    const res = await fetch("http://localhost:5000/api/personal-profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
      body: JSON.stringify(form)
    });
    const data = await res.json();
    alert(data.message || "Saved");
  };

  return (
    <div>
      <div className="page-header"><div><h1>Personal Profile</h1><p>Update your admin/staff details.</p></div></div>
      <form className="card" onSubmit={save} style={{padding:24,display:"grid",gap:12}}>
        <input placeholder="Full name" value={form.fullname} onChange={(e) => setForm({ ...form, fullname: e.target.value })} />
        <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div className="grid-3">
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
            <option value="">Gender</option><option>Male</option><option>Female</option><option>Other</option>
          </select>
          <input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
          <div></div>
        </div>
        <button className="btn btn-primary">Save Profile</button>
      </form>
    </div>
  );
}
