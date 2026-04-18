import React, { useEffect, useState } from "react";

export default function SystemSettings() {
  const [form, setForm] = useState({
    barangayName: "",
    cityMunicipality: "",
    province: "",
    captain: "",
    secretary: "",
    officeAddress: "",
    emailNotifications: true,
    smsNotifications: false,
    autoApproveSimpleRequests: false
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("http://localhost:5000/api/system-settings", {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
        });
        const data = await res.json();
        setForm(data);
      } catch {}
    })();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    const res = await fetch("http://localhost:5000/api/system-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
      body: JSON.stringify(form)
    });
    const data = await res.json();
    alert(data.message || "Saved");
  };

  return (
    <div>
      <div className="page-header"><div><h1>System Settings</h1><p>Update barangay information and notification preferences.</p></div></div>
      <form onSubmit={save} className="card" style={{padding:24,display:"grid",gap:12}}>
        <div className="grid-3">
          <input placeholder="Barangay Name" value={form.barangayName || ""} onChange={(e) => setForm({ ...form, barangayName: e.target.value })} />
          <input placeholder="City / Municipality" value={form.cityMunicipality || ""} onChange={(e) => setForm({ ...form, cityMunicipality: e.target.value })} />
          <input placeholder="Province" value={form.province || ""} onChange={(e) => setForm({ ...form, province: e.target.value })} />
        </div>
        <div className="grid-3">
          <input placeholder="Barangay Captain" value={form.captain || ""} onChange={(e) => setForm({ ...form, captain: e.target.value })} />
          <input placeholder="Barangay Secretary" value={form.secretary || ""} onChange={(e) => setForm({ ...form, secretary: e.target.value })} />
          <input placeholder="Office Address" value={form.officeAddress || ""} onChange={(e) => setForm({ ...form, officeAddress: e.target.value })} />
        </div>
        <label style={{display:"flex",gap:10,alignItems:"center"}}><input type="checkbox" checked={!!form.emailNotifications} onChange={(e) => setForm({ ...form, emailNotifications: e.target.checked })} style={{width:16}}/> Email notifications</label>
        <label style={{display:"flex",gap:10,alignItems:"center"}}><input type="checkbox" checked={!!form.smsNotifications} onChange={(e) => setForm({ ...form, smsNotifications: e.target.checked })} style={{width:16}}/> SMS notifications</label>
        <label style={{display:"flex",gap:10,alignItems:"center"}}><input type="checkbox" checked={!!form.autoApproveSimpleRequests} onChange={(e) => setForm({ ...form, autoApproveSimpleRequests: e.target.checked })} style={{width:16}}/> Auto-approve simple requests</label>
        <button className="btn btn-primary">Save Settings</button>
      </form>
    </div>
  );
}
