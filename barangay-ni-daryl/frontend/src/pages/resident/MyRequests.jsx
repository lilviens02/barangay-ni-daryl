import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import RequestModal from "./RequestModal";

export default function MyRequests() {
  const [requests, setRequests] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const token = localStorage.getItem("token");
      if (!user.id || !token) return;
      const res = await fetch(`http://localhost:5000/api/resident-requests/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setRequests(Array.isArray(data) ? data : []);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Requests</h1>
          <p>Submit and track your document requests.</p>
        </div>
        <div style={{display:"flex",gap:10}}>
          <button className="btn btn-secondary" onClick={load}><RefreshCw size={16}/> Refresh</button>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>New Request</button>
        </div>
      </div>

      <div className="card" style={{padding:0}}>
        <div style={{padding:18,borderBottom:"1px solid var(--border)",fontWeight:800}}>Request History</div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Reference</th><th>Document</th><th>Purpose</th><th>Date</th><th>Status</th></tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan="5">Loading...</td></tr> : requests.length === 0 ? (
                <tr><td colSpan="5">No requests yet.</td></tr>
              ) : requests.map((r) => (
                <tr key={r.RequestID}>
                  <td>{r.ReferenceNo}</td>
                  <td>{r.DocumentType}</td>
                  <td>{r.Purpose}</td>
                  <td>{new Date(r.DateSubmitted).toLocaleDateString()}</td>
                  <td><span className={`badge status ${String(r.Status).toLowerCase()}`}>{r.Status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && <RequestModal close={() => setShowModal(false)} onSubmitted={() => { setShowModal(false); load(); }} />}
    </div>
  );
}