import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { getResidentProfile, updateResidentProfile } from "../../api/residentApi";

export default function MyProfile() {
  const [profile, setProfile] = useState(null);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({});

  useEffect(() => {
    (async () => {
      try {
        const data = await getResidentProfile();
        setProfile(data);
        setForm({
          firstname: data.Firstname || "",
          middlename: data.Middlename || "",
          lastname: data.Lastname || "",
          address: data.Address || "",
          contactno: data.ContactNo || "",
          gender: data.Gender || "",
          dateofbirth: data.DateOfBirth ? String(data.DateOfBirth).slice(0,10) : ""
        });
      } catch {}
    })();
  }, []);

  const save = async () => {
    try {
      const data = await updateResidentProfile(form);
      setProfile(data);
      setEdit(false);
      alert("Profile updated");
    } catch (error) {
      alert(error.message);
    }
  };

  if (!profile) return <div>Loading profile...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Profile</h1>
          <p>Keep your resident information up to date.</p>
        </div>
        <button className="btn btn-primary" onClick={() => edit ? save() : setEdit(true)}>
          <Save size={16}/> {edit ? "Save Changes" : "Edit Profile"}
        </button>
      </div>

      <div className="card" style={{padding:24}}>
        <div className="grid-3">
          {[
            ["First name", "firstname"],
            ["Middle name", "middlename"],
            ["Last name", "lastname"],
            ["Contact number", "contactno"],
            ["Gender", "gender"],
            ["Birthdate", "dateofbirth"]
          ].map(([label, key]) => (
            <div key={key}>
              <div style={{fontSize:13,color:"var(--muted)",marginBottom:6}}>{label}</div>
              {edit ? <input value={form[key] || ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /> : <div style={{fontWeight:700}}>{profile[key === "firstname" ? "Firstname" : key === "middlename" ? "Middlename" : key === "lastname" ? "Lastname" : key === "contactno" ? "ContactNo" : key === "gender" ? "Gender" : "DateOfBirth"] || "-"}</div>}
            </div>
          ))}
          <div style={{gridColumn:"1 / -1"}}>
            <div style={{fontSize:13,color:"var(--muted)",marginBottom:6}}>Address</div>
            {edit ? <textarea rows="3" value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /> : <div style={{fontWeight:700}}>{profile.Address || "-"}</div>}
          </div>
          <div>
            <div style={{fontSize:13,color:"var(--muted)",marginBottom:6}}>Email</div>
            <div style={{fontWeight:700}}>{profile.Email}</div>
          </div>
          <div>
            <div style={{fontSize:13,color:"var(--muted)",marginBottom:6}}>Status</div>
            <span className={`badge status ${String(profile.AccountStatus || "").toLowerCase()}`}>{profile.AccountStatus}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
