import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import AppShell from "../../components/AppShell";
import { StatCard, StatusBadge, ProvenanceBadge } from "../../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function StudentDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  let user = null;
  if (token) {
    try {
      user = jwtDecode(token);
    } catch {
      // Ignored
    }
  }

  const [bookings, setBookings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [timetable, setTimetable] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [bookRes, reqRes, spaceRes, meRes] = await Promise.all([
          fetch(`${API_URL}/api/bookings?myBookings=true`, { headers }),
          fetch(`${API_URL}/api/bookings/request`, { headers }),
          fetch(`${API_URL}/api/spaces`),
          fetch(`${API_URL}/api/me`, { headers }),
        ]);

        const [bookData, reqData, spaceData, meData] = await Promise.all([
          bookRes.json(),
          reqRes.json(),
          spaceRes.json(),
          meRes.json(),
        ]);

        setBookings(Array.isArray(bookData) ? bookData : []);
        setRequests(Array.isArray(reqData) ? reqData : []);
        setSpaces(spaceData.spaces || []);

        const batchId = meData?.batch?.id;
        if (batchId) {
          const ttRes = await fetch(`${API_URL}/api/timetable/batch/${batchId}`, { headers });
          const ttData = await ttRes.json();
          if (ttData.generated) setTimetable(ttData.timetable);
        }
      } catch (err) {
        console.error("Dashboard data load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const activeBookingsCount = bookings.filter((b) => b.status === "CONFIRMED").length;

  return (
    <AppShell>
      <div style={{ marginBottom: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <h1 style={{ margin: 0, fontSize: "24px" }}>Welcome back, {user?.name || "Student"} 🎓</h1>
          <ProvenanceBadge status="VERIFIED_OFFICIAL" />
        </div>
        <p style={{ margin: 0, color: "#64748b", fontSize: "15px" }}>
          Access your academic class timetable, reserve study spaces, or query the SRM Campus Copilot.
        </p>
      </div>

      {/* KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "28px" }}>
        <StatCard
          title="My Timetable"
          value={timetable ? `${Object.keys(timetable).length} Days` : "Active"}
          subtitle="Enrolled semester classes"
          icon="📅"
        />
        <StatCard
          title="Active Bookings"
          value={activeBookingsCount}
          subtitle="Confirmed spaces"
          icon="🎫"
        />
        <StatCard
          title="Available Spaces"
          value={spaces.length || "16"}
          subtitle="9 official campus blocks"
          icon="🏛️"
        />
      </div>

      {/* Quick Launch Cards in Original Repository Style */}
      <h3 style={{ fontSize: "16px", marginBottom: "16px", color: "#0f172a" }}>Student Portal Services</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px", marginBottom: "32px" }}>
        <DashboardCard
          icon="📅"
          title="My Timetable"
          description="View your weekly class schedule, rooms, and assigned faculty."
          action="View Timetable"
          onClick={() => navigate("/student/timetable")}
          color="#3b82f6"
        />
        <DashboardCard
          icon="🏛️"
          title="Spaces & Venues"
          description="Browse campus seminar halls, auditoriums, and check real-time availability."
          action="Browse Spaces"
          onClick={() => navigate("/spaces")}
          color="#10b981"
        />
        <DashboardCard
          icon="📋"
          title="My Bookings"
          description="Track status of your space booking requests and confirmed reservations."
          action="View Bookings"
          onClick={() => navigate("/my-bookings")}
          color="#f59e0b"
        />
        <DashboardCard
          icon="✨"
          title="AI Campus Copilot"
          description="Ask questions about room availability, equipment, or campus locations."
          action="Launch Copilot"
          onClick={() => navigate("/ai")}
          color="#8b5cf6"
        />
      </div>

      {/* Active Reservations Table if present */}
      {bookings.length > 0 && (
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "20px" }}>
          <h4 style={{ margin: "0 0 12px 0", fontSize: "15px", color: "#0f172a" }}>Recent Booking Activity</h4>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                <th style={{ padding: "8px 12px", textAlign: "left", fontSize: "12px", fontWeight: 600, color: "#64748b", borderBottom: "1px solid #e2e8f0" }}>Title</th>
                <th style={{ padding: "8px 12px", textAlign: "left", fontSize: "12px", fontWeight: 600, color: "#64748b", borderBottom: "1px solid #e2e8f0" }}>Space</th>
                <th style={{ padding: "8px 12px", textAlign: "left", fontSize: "12px", fontWeight: 600, color: "#64748b", borderBottom: "1px solid #e2e8f0" }}>Date & Time</th>
                <th style={{ padding: "8px 12px", textAlign: "left", fontSize: "12px", fontWeight: 600, color: "#64748b", borderBottom: "1px solid #e2e8f0" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.slice(0, 5).map((b) => (
                <tr key={b.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "10px 12px", fontWeight: 600 }}>{b.title}</td>
                  <td style={{ padding: "10px 12px" }}>{b.space?.name}</td>
                  <td style={{ padding: "10px 12px", color: "#64748b" }}>{b.date} ({b.startTime} - {b.endTime})</td>
                  <td style={{ padding: "10px 12px" }}><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}

function DashboardCard({ icon, title, description, action, onClick, color }) {
  return (
    <div style={{
      background: "#fff",
      border: "1px solid #e2e8f0",
      borderRadius: "12px",
      padding: "24px",
      boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
    }}>
      <div>
        <div style={{ fontSize: "28px", marginBottom: "12px" }}>{icon}</div>
        <h3 style={{ margin: "0 0 8px", fontSize: "16px", color: "#0f172a" }}>{title}</h3>
        <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748b", lineHeight: "1.5" }}>{description}</p>
      </div>
      <button
        onClick={onClick}
        style={{
          padding: "8px 16px",
          background: color,
          color: "#fff",
          border: "none",
          borderRadius: "6px",
          fontSize: "13px",
          fontWeight: 600,
          cursor: "pointer",
          alignSelf: "flex-start",
        }}
      >
        {action}
      </button>
    </div>
  );
}
