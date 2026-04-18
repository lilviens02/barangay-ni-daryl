import React, { useEffect, useState } from "react";
import { CheckCircle, XCircle, Eye, Printer } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function ResidentApproval() {
  const [requests, setRequests] = useState([]);

  const load = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/requests`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (!res.ok) throw new Error("Failed to fetch requests");

      const data = await res.json();
      setRequests(Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : []);
    } catch (err) {
      console.error(err);
      setRequests([]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const approve = async (id) => {
    if (!confirm("Approve this request?")) return;

    const res = await fetch(`${API_BASE}/api/requests/${id}/approve`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) return alert(data.message || "Failed");

    alert(data.message || "Request approved");
    load();
  };

  const reject = async (id) => {
    if (!confirm("Reject this request?")) return;

    const res = await fetch(`${API_BASE}/api/requests/${id}/reject`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
      },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) return alert(data.message || "Failed");

    alert(data.message || "Request rejected");
    load();
  };

  const printCertificate = async (referenceNo) => {
    try {
      const res = await fetch(`${API_BASE}/api/certificates/${encodeURIComponent(referenceNo)}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Failed to fetch certificate");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (err) {
      alert(err.message || "Failed to fetch certificate");
    }
  };

  const viewDetails = (r) => {
    const name =
      [r.Firstname, r.Middlename, r.Lastname].filter(Boolean).join(" ").trim() ||
      r.fullname ||
      r.RequestedForName ||
      "-";

    alert(
      `Request ID: ${r.RequestID || r.id || "-"}\n` +
      `Reference No: ${r.ReferenceNo || "-"}\n` +
      `Name: ${name}\n` +
      `Document: ${r.DocumentType || "-"}\n` +
      `Purpose: ${r.Purpose || "-"}\n` +
      `Status: ${r.Status || "Pending"}`
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Request Approval</h1>
          <p>Approve or reject resident requests.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Purpose</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td colSpan="4">No requests found.</td>
                </tr>
              ) : (
                requests.map((r) => {
                  const id = r.RequestID || r.id;
                  const status = String(r.Status || r.status || "Pending");
                  const referenceNo = r.ReferenceNo || r.referenceNo || "";
                  const name =
                    [r.Firstname, r.Middlename, r.Lastname].filter(Boolean).join(" ").trim() ||
                    r.fullname ||
                    r.RequestedForName ||
                    "-";
                  const statusClass = status.toLowerCase();

                  return (
                    <tr key={id || referenceNo}>
                      <td>{name}</td>
                      <td>{r.Purpose || r.purpose || "-"}</td>
                      <td>
                        <span className={`badge status ${statusClass}`}>{status}</span>
                      </td>
                      <td style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button className="btn btn-secondary" onClick={() => viewDetails(r)}>
                          <Eye size={16} /> View
                        </button>

                        {status === "Pending" && (
                          <>
                            <button className="btn btn-primary" onClick={() => approve(id)}>
                              <CheckCircle size={16} /> Approve
                            </button>
                            <button className="btn btn-danger" onClick={() => reject(id)}>
                              <XCircle size={16} /> Reject
                            </button>
                          </>
                        )}

                        {status === "Approved" && (
                          <button className="btn btn-primary" onClick={() => printCertificate(referenceNo)}>
                            <Printer size={16} /> Print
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