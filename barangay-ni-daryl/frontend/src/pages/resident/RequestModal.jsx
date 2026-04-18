import React, { useState } from "react";

export default function RequestModal({ close, onSubmitted }) {
  const [form, setForm] = useState({
    documentType: "",
    purpose: "",
    onBehalf: false,
    requestedForName: ""
  });
  const [validId, setValidId] = useState(null);
  const [authorizationLetter, setAuthorizationLetter] = useState(null);
  const [ownerValidId, setOwnerValidId] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!validId) return alert("Valid ID required");
    if (!form.documentType || !form.purpose) return alert("Complete all required fields");
    if (form.onBehalf && (!authorizationLetter || !ownerValidId || !form.requestedForName)) {
      return alert("On-behalf requests require authorization letter, owner's ID, and name");
    }

    const fd = new FormData();
    fd.append("documentType", form.documentType);
    fd.append("purpose", form.purpose);
    fd.append("onBehalf", form.onBehalf ? "true" : "false");
    if (form.onBehalf) {
      fd.append("requestedForName", form.requestedForName);
      fd.append("authorizationLetter", authorizationLetter);
      fd.append("ownerValidId", ownerValidId);
    }
    fd.append("validId", validId);

    try {
      setLoading(true);
      const res = await fetch("http://localhost:5000/api/requests", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Request failed");
      alert(`Request submitted! Reference: ${data.reference}`);
      onSubmitted?.(data);
      close?.();
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(15,23,42,.45)",display:"grid",placeItems:"center",zIndex:60,padding:16}}>
      <form onSubmit={submit} className="card" style={{width:"min(640px,100%)",padding:24,borderRadius:24}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,marginBottom:12}}>
          <h2>Submit Request</h2>
          <button type="button" className="btn btn-secondary" onClick={close}>Close</button>
        </div>
        <div className="dashboard-grid" style={{gap:12}}>
          <select value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })}>
            <option value="">Choose document type</option>
            <option>Barangay Clearance</option>
            <option>Certificate of Residency</option>
            <option>Certificate of Indigency</option>
          </select>
          <textarea rows="4" placeholder="Purpose of request" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
          <div className="card" style={{padding:16,borderStyle:"dashed"}}>
            <strong>Valid ID *</strong>
            <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setValidId(e.target.files?.[0] || null)} />
          </div>
          <label style={{display:"flex",alignItems:"center",gap:10}}>
            <input type="checkbox" checked={form.onBehalf} onChange={(e) => setForm({ ...form, onBehalf: e.target.checked })} style={{width:16}} />
            Requesting for someone else?
          </label>
          {form.onBehalf && (
            <>
              <input placeholder="Name of person" value={form.requestedForName} onChange={(e) => setForm({ ...form, requestedForName: e.target.value })} />
              <div className="card" style={{padding:16,borderStyle:"dashed"}}><strong>Authorization Letter *</strong><input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setAuthorizationLetter(e.target.files?.[0] || null)} /></div>
              <div className="card" style={{padding:16,borderStyle:"dashed"}}><strong>Owner Valid ID *</strong><input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setOwnerValidId(e.target.files?.[0] || null)} /></div>
            </>
          )}
          <button className="btn btn-primary" disabled={loading}>{loading ? "Submitting..." : "Submit Request"}</button>
        </div>
      </form>
    </div>
  );
}
