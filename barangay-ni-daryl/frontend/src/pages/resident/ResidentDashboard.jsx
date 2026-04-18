import React, { useEffect, useState } from "react";
import { ClipboardList, Clock3, CircleCheck, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getResidentRequests } from "../../api/residentApi";

export default function ResidentDashboard() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const user = JSON.parse(localStorage.getItem("user") || "{}");
        if (!user.id) return;
        const data = await getResidentRequests(user.id);
        setRequests(Array.isArray(data) ? data : []);
      } catch {
        setRequests([]);
      }
    };
    load();
  }, []);

  const pending = requests.filter((r) => String(r.Status).toLowerCase() === "pending").length;
  const completed = requests.filter((r) => ["approved", "released"].includes(String(r.Status).toLowerCase())).length;
  const recent = [...requests].sort((a,b) => new Date(b.DateSubmitted) - new Date(a.DateSubmitted)).slice(0,5);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Resident Dashboard</h1>
          <p>Track requests and stay connected with the barangay office.</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate("/resident/request")}><Plus size={16}/> New Request</button>
      </div>

      <div className="grid-3" style={{marginBottom:18}}>
        {[
          ["Total Requests", requests.length, ClipboardList],
          ["Pending", pending, Clock3],
          ["Completed", completed, CircleCheck]
        ].map(([label, value, Icon]) => (
          <div key={label} className="card" style={{padding:22}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}><Icon size={20} color="#2563eb"/><strong>{label}</strong></div>
            <div style={{fontSize:34,fontWeight:800}}>{value}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{padding:0}}>
        <div style={{padding:18,borderBottom:"1px solid var(--border)",fontWeight:800}}>Recent Requests</div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Reference</th><th>Document</th><th>Date</th><th>Status</th></tr>
            </thead>
            <tbody>
              {recent.length === 0 ? (
                <tr><td colSpan="4">No requests yet.</td></tr>
              ) : recent.map((req) => (
                <tr key={req.RequestID}>
                  <td>{req.ReferenceNo}</td>
                  <td>{req.DocumentType}</td>
                  <td>{new Date(req.DateSubmitted).toLocaleDateString()}</td>
                  <td><span className={`badge status ${String(req.Status).toLowerCase()}`}>{req.Status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
