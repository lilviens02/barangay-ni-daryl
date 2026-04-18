import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function CertificatePage() {
  const { referenceNo } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    const run = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/certificates/${encodeURIComponent(referenceNo)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || "Failed to fetch certificate");
        }

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      } catch (error) {
        alert(error.message);
      } finally {
        navigate("/staff/dashboard");
      }
    };

    run();
  }, [referenceNo, navigate]);

  return <div className="page">Opening certificate...</div>;
}