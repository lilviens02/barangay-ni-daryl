import React, { useEffect, useState } from "react";

export default function TransactionHistory() {
  const [history, setHistory] = useState([]);

  const load = async () => {
    try {
      const res = await fetch("http://localhost:5000/api/history", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      const data = await res.json();
      setHistory(Array.isArray(data) ? data : []);
    } catch {
      setHistory([]);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-header"><div><h1>Transaction History</h1><p>Audit trail for requests, email notifications, and actions.</p></div></div>
      <div className="card" style={{padding:0}}>
        <div style={{padding:18,borderBottom:"1px solid var(--border)",fontWeight:800}}>Audit Trail</div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>User</th><th>Action</th><th>Reference</th><th>Status</th><th>Details</th></tr></thead>
            <tbody>
              {history.length === 0 ? <tr><td colSpan="6">No history found.</td></tr> : history.map((h, idx) => (
                <tr key={idx}>
                  <td>{new Date(h.timestamp).toLocaleString()}</td>
                  <td>{h.userId}</td>
                  <td>{h.action}</td>
                  <td>{h.referenceNo}</td>
                  <td>{h.status || "-"}</td>
                  <td>{h.details || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
