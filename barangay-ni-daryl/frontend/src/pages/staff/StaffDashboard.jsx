import React, { useEffect, useState } from "react";
import { getRequests } from "../../api/staffApi";
import { useNavigate } from "react-router-dom";

export default function StaffDashboard() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const load = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const data = await getRequests(`?${params.toString()}`);
      setRequests(Array.isArray(data.data) ? data.data : Array.isArray(data) ? data : []);
    } catch {
      setRequests([]);
    }
  };

  useEffect(() => {
    load();
  }, []);

 const openCertificate = async (referenceNo) => {
  try {
    if (!referenceNo) return;

    const res = await fetch(
      `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/certificate/${encodeURIComponent(referenceNo)}`,
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      }
    );

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || "Failed to fetch certificate");
    }

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");

    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  } catch (err) {
    alert(err.message || "Failed to open certificate");
  }
};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Staff Dashboard</h1>
          <p>Process requests and monitor resident submissions.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 18 }}>
        <div className="grid-4">
          <input
            placeholder="Search by name or reference"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option>Pending</option>
            <option>Approved</option>
            <option>Rejected</option>
          </select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn btn-primary" onClick={load}>
            Search
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: 18, borderBottom: "1px solid var(--border)", fontWeight: 800 }}>
          Incoming Requests
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ref</th>
                <th>Resident</th>
                <th>Document</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td colSpan="6">No requests found.</td>
                </tr>
              ) : (
                requests.map((r) => {
                  const referenceNo = r.ReferenceNo || r.referenceNo || "";
                  const status = String(r.Status || r.status || "").trim();
                  const resident =
                    [r.Firstname, r.Middlename, r.Lastname].filter(Boolean).join(" ").trim() ||
                    r.fullname ||
                    r.RequestedForName ||
                    "-";

                  return (
                    <tr key={r.RequestID || r.id || referenceNo}>
                      <td>{referenceNo}</td>
                      <td>{resident}</td>
                      <td>{r.DocumentType || r.documentType || "-"}</td>
                      <td>{r.DateSubmitted ? new Date(r.DateSubmitted).toLocaleDateString() : "-"}</td>
                      <td>
                        <span className={`badge status ${status.toLowerCase()}`}>{status}</span>
                      </td>
                      <td style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {status === "Approved" && (
                          <button className="btn btn-primary" onClick={() => openCertificate(referenceNo)}>
                            Print
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}