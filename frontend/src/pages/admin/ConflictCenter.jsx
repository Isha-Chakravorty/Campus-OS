import React, { useState, useEffect } from "react";
import AppShell from "../../components/AppShell";
import {
  PageHeader,
  ProvenanceBadge,
  EmptyState,
  LoadingSkeleton,
} from "../../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function ConflictCenter() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [conflicts, setConflicts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [spaces, setSpaces] = useState([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState("");

  useEffect(() => {
    loadSpaces();
    loadConflicts();
  }, [filterDate, selectedSpaceId]);

  const loadSpaces = async () => {
    try {
      const res = await fetch(`${API_URL}/api/spaces`, { headers });
      const data = await res.json();
      setSpaces(data.spaces || []);
    } catch {
      // Non-blocking
    }
  };

  const loadConflicts = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams();
      if (filterDate) params.append("eventDate", filterDate);
      if (selectedSpaceId) params.append("spaceId", selectedSpaceId);

      const res = await fetch(`${API_URL}/api/conflicts?${params.toString()}`, { headers });
      const data = await res.json();
      setConflicts(data.conflicts || []);
    } catch {
      setErrorMsg("Failed to synchronize campus conflict analysis.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Campus Conflict & Anomaly Center"
        subtitle="Autonomous detection of overlapping reservations, academic timetable collisions, and equipment over-allocation."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRMIST Automated Engine" />}
        actions={
          <button
            onClick={loadConflicts}
            style={{
              padding: "8px 16px",
              borderRadius: "var(--radius-md)",
              background: "var(--bg-surface-elevated)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-main)",
              fontSize: "13px",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🔄</span> Re-scan Conflicts
          </button>
        }
      />

      {errorMsg && (
        <div
          style={{
            padding: "14px 20px",
            borderRadius: "var(--radius-md)",
            background: "rgba(244, 63, 94, 0.15)",
            border: "1px solid rgba(244, 63, 94, 0.3)",
            color: "#f43f5e",
            fontWeight: 600,
            fontSize: "14px",
            marginBottom: "20px",
          }}
        >
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Filter / Filter Panel */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-lg)",
          padding: "16px 20px",
          marginBottom: "24px",
          display: "flex",
          gap: "16px",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-main)" }}>Filter Conflict Scope:</span>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <label style={{ fontSize: "12px", color: "var(--text-dim)" }}>Date:</label>
          <input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            style={{
              padding: "6px 12px",
              borderRadius: "var(--radius-md)",
              background: "var(--bg-surface-elevated)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-main)",
              fontSize: "13px",
            }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <label style={{ fontSize: "12px", color: "var(--text-dim)" }}>Space:</label>
          <select
            value={selectedSpaceId}
            onChange={(e) => setSelectedSpaceId(e.target.value)}
            style={{
              padding: "6px 12px",
              borderRadius: "var(--radius-md)",
              background: "var(--bg-surface-elevated)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-main)",
              fontSize: "13px",
            }}
          >
            <option value="">All SRM Spaces</option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.building?.name})
              </option>
            ))}
          </select>
        </div>

        {(filterDate || selectedSpaceId) && (
          <button
            onClick={() => {
              setFilterDate("");
              setSelectedSpaceId("");
            }}
            style={{
              background: "none",
              color: "var(--primary-400)",
              fontSize: "12px",
              fontWeight: 600,
              padding: 0,
            }}
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Main Conflict List */}
      {loading ? (
        <LoadingSkeleton rows={4} height="120px" />
      ) : conflicts.length === 0 ? (
        <EmptyState
          icon="🛡️"
          title="Zero Scheduling Conflicts Detected"
          message={
            filterDate || selectedSpaceId
              ? "No overlapping reservations found for the selected space/date filter."
              : "All academic timetables and ad-hoc booking allocations are running with 100% temporal alignment across campus."
          }
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {conflicts.map((c, idx) => (
            <div
              key={idx}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid rgba(244, 63, 94, 0.3)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "18px" }}>⚠️</span>
                  <span style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)" }}>
                    {c.type === "AD_HOC_OVERLAP" ? "Ad-Hoc Booking Overlap Collision" : c.type || "Schedule Collision"}
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      padding: "2px 8px",
                      borderRadius: "var(--radius-full)",
                      background: "rgba(244, 63, 94, 0.15)",
                      color: "#f43f5e",
                      fontWeight: 800,
                      border: "1px solid rgba(244, 63, 94, 0.3)",
                    }}
                  >
                    SEVERITY: {c.severity || "HIGH"}
                  </span>
                </div>
                <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                  Date: <strong>{c.date}</strong>
                </div>
              </div>

              <div style={{ fontSize: "14px", color: "var(--text-main)" }}>
                Target Venue: <strong>{c.resource}</strong> {c.building && `(${c.building})`}
              </div>

              {/* Overlapping Entities Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "4px" }}>
                <div style={{ padding: "12px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase" }}>
                    Allocation A (Booked)
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", marginTop: "4px" }}>
                    {c.bookingA?.title || "Booking #" + c.bookingA?.id}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                    Time Slot: <strong>{c.bookingA?.time}</strong> • Booked by: {c.bookingA?.user}
                  </div>
                </div>

                <div style={{ padding: "12px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase" }}>
                    Allocation B (Conflicting)
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", marginTop: "4px" }}>
                    {c.bookingB?.title || "Booking #" + c.bookingB?.id}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                    Time Slot: <strong>{c.bookingB?.time}</strong> • Booked by: {c.bookingB?.user}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "4px", paddingTop: "10px", borderTop: "1px solid var(--border-subtle)" }}>
                <span style={{ fontSize: "12px", color: "var(--text-dim)" }}>
                  Resolution: Reassign Allocation B to an alternative space or adjust operational hours.
                </span>
                <ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRM Real-Time Detection" />
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
