import React, { useState } from "react";
import { submitFeedback } from "../../api/residentApi";

export default function Feedback() {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      await submitFeedback({ rating, comment, anonymous, name, email });
      alert("Feedback submitted");
      setComment("");
    } catch (error) {
      alert(error.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div><h1>Feedback</h1><p>Tell us how your barangay service experience went.</p></div>
      </div>
      <form className="card" style={{padding:24,display:"grid",gap:14}} onSubmit={submit}>
        <div className="grid-3">
          <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} disabled={anonymous} />
          <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={anonymous} />
          <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
            {[5,4,3,2,1].map((n) => <option key={n} value={n}>{n} Star{n>1?"s":""}</option>)}
          </select>
        </div>
        <textarea rows="5" placeholder="Your feedback" value={comment} onChange={(e) => setComment(e.target.value)} />
        <label style={{display:"flex",alignItems:"center",gap:10}}>
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} style={{width:16}} />
          Submit anonymously
        </label>
        <button className="btn btn-primary">Submit Feedback</button>
      </form>
    </div>
  );
}
