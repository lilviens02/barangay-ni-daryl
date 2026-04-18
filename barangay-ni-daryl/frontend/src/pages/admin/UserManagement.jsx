import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");

  const load = async () => {
    try {
      const qs = new URLSearchParams();
      if (role) qs.set("role", role);
      if (search) qs.set("search", search);
      const res = await fetch(`http://localhost:5000/api/users?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      setUsers(Array.isArray(data.data) ? data.data : []);
    } catch {
      setUsers([]);
    }
  };

  useEffect(() => { load(); }, []);

  const deleteUser = async (id, role) => {
    if (!confirm("Delete this user?")) return;
    try {
      await fetch(`http://localhost:5000/api/users/${id}?role=${encodeURIComponent(role)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      load();
    } catch {}
  };

  const exportCsv = () => {
    const rows = [["ID", "Name", "Email", "Role", "Status"], ...users.map((u) => [u.id, u.Firstname ? `${u.Firstname} ${u.Lastname || ""}` : u.FullName, u.Email, u.role, u.Status])];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "users.csv";
    a.click();
  };

  return (
    <div>
      <div className="page-header"><div><h1>User Management</h1><p>Search and export resident/staff accounts.</p></div></div>
      <div className="card" style={{padding:18,marginBottom:18}}>
        <div className="grid-3">
          <input placeholder="Search users..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            <option value="resident">Resident</option>
            <option value="staff">Staff</option>
            <option value="superadmin">Super Admin</option>
          </select>
          <button className="btn btn-primary" onClick={load}>Search</button>
        </div>
      </div>
      <div className="card" style={{padding:0}}>
        <div style={{padding:18,borderBottom:"1px solid var(--border)",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <strong>Users</strong>
          <button className="btn btn-secondary" onClick={exportCsv}><Download size={16}/> Export CSV</button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {users.length === 0 ? <tr><td colSpan="6">No users found.</td></tr> : users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.Firstname ? `${u.Firstname} ${u.Lastname || ""}` : u.FullName}</td>
                  <td>{u.Email}</td>
                  <td>{u.role}</td>
                  <td><span className={`badge status ${String(u.Status || "").toLowerCase()}`}>{u.Status || "Approved"}</span></td>
                  <td>
                    <button className="btn btn-danger" onClick={() => deleteUser(u.id, u.role)}>Delete</button>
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
