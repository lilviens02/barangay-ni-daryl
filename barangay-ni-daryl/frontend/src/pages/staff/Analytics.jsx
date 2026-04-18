import React, { useEffect, useState } from "react";
import {
  BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";

const COLORS = ["#2563eb", "#ec4899", "#8b5cf6"];

// ✅ FIXED: Use environment variable instead of hardcoded URL
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Analytics() {
  const [timeframe, setTimeframe] = useState("monthly");
  const [data, setData] = useState({
    trends: [],
    gender: [],
    ageGroups: [],
    stats: { total: 0, pending: 0, approved: 0, rejected: 0 }
  });

  const load = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/analytics?timeframe=${timeframe}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`
        }
      });

      // ✅ FIXED: handle non-200 responses safely
      if (!res.ok) throw new Error("Failed to fetch analytics");

      const json = await res.json();

      setData({
        trends: (json.trends || []).map((x) => ({
          date: String(x.date),
          requests: Number(x.count || 0)
        })),
        gender: [
          { name: "Male", value: Number(json.gender?.male || 0) },
          { name: "Female", value: Number(json.gender?.female || 0) },
          { name: "Other", value: Number(json.gender?.other || 0) }
        ],
        ageGroups: [
          { name: "Youth", value: Number(json.ageGroups?.youth || 0) },
          { name: "Adult", value: Number(json.ageGroups?.adult || 0) },
          { name: "Senior", value: Number(json.ageGroups?.senior || 0) }
        ],
        stats: json.stats || { total: 0, pending: 0, approved: 0, rejected: 0 }
      });
    } catch (err) {
      console.error("Analytics load error:", err); // ✅ FIXED: debug visibility
      setData({
        trends: [],
        gender: [],
        ageGroups: [],
        stats: { total: 0, pending: 0, approved: 0, rejected: 0 }
      });
    }
  };

  useEffect(() => { load(); }, [timeframe]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Analytics</h1>
          <p>Demographic and request frequency dashboard.</p>
        </div>

        <select
          value={timeframe}
          onChange={(e) => setTimeframe(e.target.value)}
          style={{ width: 180 }}
        >
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </select>
      </div>

      <div className="grid-4" style={{ marginBottom: 18 }}>
        {[
          ["Total", data.stats.total],
          ["Pending", data.stats.pending],
          ["Approved", data.stats.approved],
          ["Rejected", data.stats.rejected]
        ].map(([label, value]) => (
          <div key={label} className="card" style={{ padding: 20 }}>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>{label}</div>
            <div style={{ fontSize: 30, fontWeight: 800 }}>{value}</div>
          </div>
        ))}
      </div>

      <div className="grid-3">
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Request Trends</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data.trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Line dataKey="requests" stroke="#2563eb" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Gender</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={data.gender} dataKey="value" nameKey="name" outerRadius={90} label>
                {data.gender.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginBottom: 12 }}>Age Groups</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.ageGroups}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}