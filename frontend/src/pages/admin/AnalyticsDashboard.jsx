import React, { useState, useEffect } from "react";
import AppShell from "../../components/AppShell";
import {
  PageHeader,
  StatCard,
  ProvenanceBadge,
  EmptyState,
  LoadingSkeleton,
} from "../../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AnalyticsDashboard() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    loadUtilization();
  }, []);

  const loadUtilization = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/api/resources/utilization`, { headers });
      const json = await res.json();
      setData(json);
    } catch {
      setErrorMsg("Failed to compute campus utilization metrics.");
    } finally {
      setLoading(false);
    }
  };

  const summary = data?.summary || {};
  const buildingUtil = data?.buildingUtilization || [];
  const spaceUtil = data?.spaceUtilization || [];
  const hourlyHeatmap = data?.hourlyHeatmap || [];

  return (
    <AppShell>
      <PageHeader
        title="Campus Resource Utilization Analytics"
        subtitle="Operational load, space efficiency, and scheduled capacity analysis computed across official institutional hours."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRM Institutional Hours (40h/wk)" />}
        actions={
          <button
            onClick={loadUtilization}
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
            <span>🔄</span> Refresh Analytics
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

      {loading ? (
        <LoadingSkeleton rows={5} height="80px" />
      ) : !data ? (
        <EmptyState icon="📊" title="No Utilization Data" message="Unable to load campus utilization records." />
      ) : (
        <div>
          {/* Top KPI Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginBottom: "28px",
            }}
          >
            <StatCard
              title="Campus Utilization Rate"
              value={`${summary.campusUtilizationRate || 0}%`}
              subtitle="Calculated over 40h/wk window"
              icon="📈"
              color="#257ff9"
            />
            <StatCard
              title="Total Monitored Spaces"
              value={summary.totalSpaces || 0}
              subtitle="Auditoria, Labs & Halls"
              icon="🏛️"
              color="#06b6d4"
            />
            <StatCard
              title="Aggregate Seating Capacity"
              value={summary.totalCapacity?.toLocaleString() || 0}
              subtitle="Seats across SRM-KTR venues"
              icon="👥"
              color="#10b981"
            />
            <StatCard
              title="Total Booked Hours"
              value={`${summary.totalBookedHours || 0} hrs`}
              subtitle="Academic & ad-hoc allocation"
              icon="⏱️"
              color="#f59e0b"
            />
          </div>

          {/* Dual Column: Building Utilization & Hourly Heatmap */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(450px, 1fr))",
              gap: "24px",
              marginBottom: "28px",
            }}
          >
            {/* Building Level Comparison */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
                  Building Utilization Comparison
                </h3>
                <span style={{ fontSize: "11px", color: "var(--text-dim)", textTransform: "uppercase" }}>
                  Load % (Booked vs Capacity)
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {buildingUtil.map((b, idx) => (
                  <div key={idx}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                      <span style={{ fontWeight: 600, color: "var(--text-main)" }}>{b.buildingName}</span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {b.utilizationRate}% ({b.bookedHours} hrs / {b.totalSpaces} spaces)
                      </span>
                    </div>
                    <div
                      style={{
                        height: "10px",
                        borderRadius: "5px",
                        background: "var(--bg-surface-elevated)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${Math.min(b.utilizationRate, 100)}%`,
                          background:
                            b.utilizationRate > 50
                              ? "linear-gradient(90deg, #10b981, #06b6d4)"
                              : b.utilizationRate > 20
                              ? "linear-gradient(90deg, #257ff9, #38bdf8)"
                              : "var(--primary-600)",
                          borderRadius: "5px",
                          transition: "width 0.8s ease-in-out",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Time Slot Heatmap */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
                  Time Slot Density Heatmap
                </h3>
                <span style={{ fontSize: "11px", color: "var(--text-dim)", textTransform: "uppercase" }}>
                  Simultaneous Bookings
                </span>
              </div>

              {hourlyHeatmap.length === 0 ? (
                <p style={{ fontSize: "13px", color: "var(--text-dim)", fontStyle: "italic" }}>
                  No concentrated peak slots detected.
                </p>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "10px" }}>
                  {hourlyHeatmap.map((slot, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: "12px",
                        borderRadius: "var(--radius-md)",
                        background:
                          slot.bookedSpacesCount > 2
                            ? "rgba(244, 63, 94, 0.15)"
                            : slot.bookedSpacesCount > 0
                            ? "rgba(37, 127, 249, 0.15)"
                            : "var(--bg-surface-elevated)",
                        border: `1px solid ${
                          slot.bookedSpacesCount > 2
                            ? "rgba(244, 63, 94, 0.3)"
                            : slot.bookedSpacesCount > 0
                            ? "rgba(37, 127, 249, 0.3)"
                            : "var(--border-subtle)"
                        }`,
                        textAlign: "center",
                      }}
                    >
                      <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-main)" }}>
                        {slot.timeSlot}
                      </div>
                      <div
                        style={{
                          fontSize: "18px",
                          fontWeight: 800,
                          color: slot.bookedSpacesCount > 2 ? "#f43f5e" : "var(--primary-400)",
                          marginTop: "4px",
                        }}
                      >
                        {slot.bookedSpacesCount}
                      </div>
                      <div style={{ fontSize: "10px", color: "var(--text-dim)" }}>active spaces</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Space-by-Space Ranked Utilization Table */}
          <div
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "var(--radius-lg)",
              padding: "20px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <div>
                <h3 style={{ margin: "0 0 4px", fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
                  Space Utilization Leaderboard
                </h3>
                <p style={{ margin: 0, fontSize: "12px", color: "var(--text-muted)" }}>
                  Ranked by operational utilization hours across institutional schedules
                </p>
              </div>
              <ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRM Timetable & Bookings" />
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-subtle)", textAlign: "left", color: "var(--text-dim)" }}>
                    <th style={{ padding: "10px" }}>Space Name</th>
                    <th style={{ padding: "10px" }}>Building</th>
                    <th style={{ padding: "10px" }}>Type</th>
                    <th style={{ padding: "10px" }}>Capacity</th>
                    <th style={{ padding: "10px" }}>Booked Hours</th>
                    <th style={{ padding: "10px" }}>Utilization</th>
                  </tr>
                </thead>
                <tbody>
                  {spaceUtil.map((s, idx) => (
                    <tr
                      key={s.spaceId || idx}
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        color: "var(--text-main)",
                      }}
                    >
                      <td style={{ padding: "12px 10px", fontWeight: 700 }}>{s.spaceName}</td>
                      <td style={{ padding: "12px 10px", color: "var(--text-muted)" }}>{s.buildingName}</td>
                      <td style={{ padding: "12px 10px" }}>
                        <span
                          style={{
                            fontSize: "11px",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            background: "var(--bg-surface-elevated)",
                          }}
                        >
                          {s.type}
                        </span>
                      </td>
                      <td style={{ padding: "12px 10px" }}>{s.capacity} seats</td>
                      <td style={{ padding: "12px 10px" }}>{s.bookedHours} hrs</td>
                      <td style={{ padding: "12px 10px", width: "180px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div
                            style={{
                              flex: 1,
                              height: "6px",
                              borderRadius: "3px",
                              background: "var(--bg-surface-elevated)",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                height: "100%",
                                width: `${Math.min(s.utilizationRate, 100)}%`,
                                background: "var(--primary-600)",
                                borderRadius: "3px",
                              }}
                            />
                          </div>
                          <span style={{ fontSize: "12px", fontWeight: 600 }}>{s.utilizationRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
