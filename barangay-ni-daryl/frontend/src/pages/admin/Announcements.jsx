import React, { useEffect, useState } from "react";

export default function Announcements() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: "", content: "" });

  const load = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/announcements", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    const res = await fetch("http://localhost:5000/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
      body: JSON.stringify(form)
    });
    const data = await res.json();
    if (res.ok) {
      alert(data.message);
      setForm({ title: "", content: "" });
      load();
    } else {
      alert(data.message || "Failed");
    }
  };

  return (
    <div>
      <div className="page-header"><div><h1>Announcements</h1><p>Post important community updates.</p></div></div>
      <form className="card" onSubmit={submit} style={{padding:24,marginBottom:18,display:"grid",gap:12}}>
        <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea rows="4" placeholder="Content" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        <button className="btn btn-primary">Publish Announcement</button>
      </form>
      <div className="card" style={{padding:0}}>
        <div style={{padding:18,borderBottom:"1px solid var(--border)",fontWeight:800}}>Latest Announcements</div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Title</th><th>Content</th><th>Created</th></tr></thead>
            <tbody>
              {items.length === 0 ? <tr><td colSpan="3">No announcements found.</td></tr> : items.map((a) => (
                <tr key={a.AnnouncementID}>
                  <td>{a.Title}</td>
                  <td>{a.Content}</td>
                  <td>{new Date(a.CreatedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
