import React, { useEffect, useState } from "react";
import { getResidentSettings, saveResidentSettings, exportResidentData, deleteResidentAccount } from "../../api/residentApi";

export default function ResidentSettings() {
  const [settings, setSettings] = useState({ emailNotifications: true, smsAlerts: false, documentReadyAlert: true, publicProfile: false });
  useEffect(() => {
    (async () => {
      try {
        const data = await getResidentSettings();
        setSettings({
          emailNotifications: Boolean(data.EmailNotifications),
          smsAlerts: Boolean(data.SmsAlerts),
          documentReadyAlert: Boolean(data.DocumentReadyAlert),
          publicProfile: Boolean(data.PublicProfile)
        });
      } catch {}
    })();
  }, []);

  const save = async (next) => {
    setSettings(next);
    try { await saveResidentSettings(next); } catch (error) { alert(error.message); }
  };

  return (
    <div>
      <div className="page-header">
        <div><h1>Settings</h1><p>Manage notifications, data export, and privacy.</p></div>
      </div>
      <div className="card" style={{padding:24,display:"grid",gap:14}}>
        {[
          ["Email Notifications", "emailNotifications"],
          ["SMS Alerts", "smsAlerts"],
          ["Document Ready Alert", "documentReadyAlert"],
          ["Public Profile", "publicProfile"]
        ].map(([label, key]) => (
          <label key={key} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,padding:"10px 0",borderBottom:"1px solid var(--border)"}}>
            <div>
              <div style={{fontWeight:700}}>{label}</div>
              <div style={{fontSize:13,color:"var(--muted)"}}>Toggle this preference</div>
            </div>
            <input type="checkbox" checked={settings[key]} onChange={(e) => save({ ...settings, [key]: e.target.checked })} style={{width:18,height:18}} />
          </label>
        ))}
        <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:8}}>
          <button className="btn btn-secondary" onClick={async () => {
            const data = await exportResidentData();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "barangay-data.json";
            a.click();
          }}>Export Data</button>
          <button className="btn btn-danger" onClick={async () => {
            if (!confirm("Delete your account?")) return;
            await deleteResidentAccount();
            localStorage.clear();
            window.location.href = "/";
          }}>Delete Account</button>
        </div>
      </div>
    </div>
  );
}
