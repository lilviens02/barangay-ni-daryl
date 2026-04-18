import React, { useEffect, useState } from "react";
import { Search, UserCheck, Trash2 } from "lucide-react";

// ✅ FIXED: API base
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Residents() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");

  const load = async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      qs.set("role", "resident");

      const res = await fetch(`${API_BASE}/api/users?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });

      if (!res.ok) throw new Error("Failed to fetch");

      const data = await res.json();
      setRows(Array.isArray(data.data) ? data.data : []);
    } catch (err) {
      console.error(err);
      setRows([]);
    }
  };

  useEffect(() => { load(); }, []);

  // ✅ FIXED: Safe delete with confirmation
  const deleteResident = async (id) => {
    if (!confirm("Are you sure you want to delete this resident?")) return;

    try {
      const res = await fetch(`${API_BASE}/api/users/${id}?role=resident`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Delete failed");

      alert("Resident deleted");
      load();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Residents</h1>
          <p>Centralized resident profile management.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 10 }}>
          <input
            placeholder="Search residents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn btn-primary" onClick={load}>
            <Search size={16}/> Search
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: 18, borderBottom: "1px solid var(--border)", fontWeight: 800 }}>
          Resident Records
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th><th>Email</th><th>Address</th>
                <th>Contact</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan="6">No residents found.</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id}>
                  <td>{`${r.Firstname || ""} ${r.Middlename || ""} ${r.Lastname || ""}`}</td>
                  <td>{r.Email}</td>
                  <td>{r.Address || "-"}</td>
                  <td>{r.ContactNo || "-"}</td>
                  <td>
                    <span className={`badge status ${String(r.Status || "").toLowerCase()}`}>
                      {r.Status || "Approved"}
                    </span>
                  </td>

                  <td style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn btn-primary">
                      <UserCheck size={16}/> View
                    </button>

                    <button
                      className="btn btn-danger"
                      onClick={() => deleteResident(r.id)}
                    >
                      <Trash2 size={16}/> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>

          </table>
        </div>
      </div>
    </div>
  );
}