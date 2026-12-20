import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import AppShell from "../../components/AppShell";
import { StatCard, StatusBadge, ProvenanceBadge } from "../../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function FacultyDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  let user = null;
  if (token) {
    try {
      user = jwtDecode(token);
    } catch {
      // Handled
    }
  }

  const [bookings, setBookings] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [bookRes, schedRes, spaceRes] = await Promise.all([
          fetch(`${API_URL}/api/bookings?myBookings=true`, { headers }),
          fetch(`${API_URL}/api/timetable/faculty`, { headers }),
          fetch(`${API_URL}/api/spaces`),
        ]);

        const [bookData, schedData, spaceData] = await Promise.all([
          bookRes.json(),
          schedRes.json(),
          spaceRes.json(),
        ]);

        setBookings(Array.isArray(bookData) ? bookData : []);
        if (schedData.generated) setSchedule(schedData.timetable);
        setSpaces(spaceData.spaces || []);
      } catch (err) {
        console.error("Faculty dashboard load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const totalAssignedClasses = schedule
    ? Object.values(schedule).reduce((sum, slots) => sum + slots.length, 0)
    : 0;

  return (
    <AppShell>
      <div style={{ marginBottom: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <h1 style={{ margin: 0, fontSize: "24px" }}>Welcome, Professor {user?.name || "Faculty"} 👨‍🏫</h1>
          <ProvenanceBadge status="VERIFIED_OFFICIAL" />
        </div>
        <p style={{ margin: 0, color: "#64748b", fontSize: "15px" }}>
          Review your weekly academic teaching obligations, book departmental labs, and check campus availability.
        </p>
      </div>

      {/* KPI STRIP */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "28px" }}>
        <StatCard
          title="Assigned Classes"
          value={totalAssignedClasses}
          subtitle="Hours this week"
          icon="📚"
        />
        <StatCard
          title="Event Bookings"
          value={bookings.length}
          subtitle="Departmental reservations"
          icon="🎫"
        />
        <StatCard
          title="Campus Venues"
          value={spaces.length || "16"}
          subtitle="Available for allocation"
          icon="🏛️"
        />
      </div>

      {/* Quick Launch Cards in Original Repository Style */}
      <h3 style={{ fontSize: "16px", marginBottom: "16px", color: "#0f172a" }}>Faculty Services</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px", marginBottom: "32px" }}>
        <DashboardCard
          icon="📋"
          title="My Teaching Schedule"
          description="See all your assigned classes, laboratories, batches, and lecture halls."
          action="View Schedule"
          onClick={() => navigate("/faculty/timetable")}
          color="#10b981"
        />
        <DashboardCard
          icon="🏛️"
          title="Reserve a Venue"
          description="Request seminar halls, auditoriums, and smart rooms for workshops or exams."
          action="Browse Spaces"
          onClick={() => navigate("/spaces")}
          color="#3b82f6"
        />
        <DashboardCard
          icon="🎫"
          title="My Reservations"
          description="Check the approval status of your requested spaces and upcoming bookings."
          action="View Bookings"
          onClick={() => navigate("/my-bookings")}
          color="#f59e0b"
        />
        <DashboardCard
          icon="✨"
          title="Campus Copilot"
          description="Query campus resource constraints and find ideal venues for faculty events."
          action="Ask Copilot"
          onClick={() => navigate("/ai")}
          color="#8b5cf6"
        />
      </div>

      {/* Active Bookings Table */}
      {bookings.length > 0 && (
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "20px" }}>
          <h4 style={{ margin: "0 0 12px 0", fontSize: "15px", color: "#0f172a" }}>My Departmental Reservations</h4>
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
