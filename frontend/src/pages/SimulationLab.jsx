import React, { useState, useEffect } from "react";
import AppShell from "../components/AppShell";
import {
  PageHeader,
  StatusBadge,
  ProvenanceBadge,
  AlternativeResourceCard,
  LoadingSkeleton,
} from "../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function SimulationLab() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);

  // Selected Simulation Scenario
  const [activeScenario, setActiveScenario] = useState("SCENARIO_TURING_CLOSED");
  const [customDisabledSpaceId, setCustomDisabledSpaceId] = useState("");
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulationResults, setSimulationResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    loadSimulationData();
  }, []);

  const loadSimulationData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/spaces`, { headers });
      const sJson = await res.json();
      setSpaces(sJson.spaces || []);
    } catch {
      // Non-blocking
    } finally {
      setLoading(false);
    }
  };

  // Run What-If Simulation on Backend Service (Zero DB mutation)
  const executeSimulation = async () => {
    setSimulationRunning(true);
    setErrorMsg("");

    try {
      let scenarioType = "RESOURCE_UNAVAILABLE";
      let buildingName = null;
      let resourceId = null;

      if (activeScenario === "SCENARIO_TURING_CLOSED") {
        scenarioType = "RESOURCE_UNAVAILABLE";
        const turing = spaces.find((s) => s.name?.includes("Turing"));
        resourceId = turing ? turing.id : 1;
      } else if (activeScenario === "SCENARIO_TECHPARK_SHUTDOWN") {
        scenarioType = "BUILDING_UNAVAILABLE";
        buildingName = "Tech Park";
      } else if (activeScenario === "SCENARIO_AUDITORIUM_SYMPOSIUM") {
        scenarioType = "EVENT_TAKEOVER";
      } else if (activeScenario === "SCENARIO_CUSTOM" && customDisabledSpaceId) {
        scenarioType = "RESOURCE_UNAVAILABLE";
        resourceId = parseInt(customDisabledSpaceId, 10);
      }

      const res = await fetch(`${API_URL}/api/simulation/run`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          scenarioType,
          resourceId,
          buildingName,
          date: "2026-10-25",
          startTime: "08:00",
          endTime: "18:00",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSimulationResults(data);
      } else {
        setErrorMsg(data.message || "Simulation execution failed.");
      }
    } catch {
      setErrorMsg("Connection error while running simulation engine.");
    } finally {
      setSimulationRunning(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Campus Simulation Lab"
        subtitle="Evaluate 'What-If' scenarios and test institutional resilience against venue shutdowns, outages, or sudden capacity shifts."
        badge={<ProvenanceBadge status="DEMO_DATA" source="SRM Backend In-Memory Simulation Engine" />}
        actions={
          <button
            onClick={executeSimulation}
            disabled={simulationRunning}
            style={{
              padding: "10px 20px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "#2563eb",
              backgroundImage: "linear-gradient(135deg, #257ff9, #06b6d4)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 800,
              boxShadow: "0 4px 14px rgba(37, 127, 249, 0.4)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              border: "none",
              cursor: simulationRunning ? "not-allowed" : "pointer",
            }}
          >
            <span>🧪</span>
            <span>{simulationRunning ? "Simulating..." : "Run Backend Simulation Engine"}</span>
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

      {/* Safety Notice Banner */}
      <div
        style={{
          padding: "14px 20px",
          borderRadius: "var(--radius-md)",
          background: "rgba(6, 182, 212, 0.12)",
          border: "1px solid rgba(6, 182, 212, 0.3)",
          color: "var(--text-main)",
          fontSize: "13px",
          marginBottom: "24px",
          display: "flex",
          alignItems: "center",
          gap: "10px",
        }}
      >
        <span>🛡️</span>
        <span>
          <strong>Isolated Backend Sandbox:</strong> Connected to <code>POST /api/simulation/run</code>. Simulations evaluate real SRM-KTR reservations in-memory. Zero database tables or student records are mutated.
        </span>
      </div>

      {/* Scenario Selector Panel */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-lg)",
          padding: "20px",
          marginBottom: "28px",
        }}
      >
        <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
          Select What-If Failure / Load Scenario
        </h3>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "12px" }}>
          {[
            {
              id: "SCENARIO_TURING_CLOSED",
              title: "Turing Hall Unavailable",
              subtitle: "Civil / HVAC emergency closure in Tech Park",
              icon: "🚧",
            },
            {
              id: "SCENARIO_TECHPARK_SHUTDOWN",
              title: "Tech Park Complete Outage",
              subtitle: "Entire block offline due to grid servicing",
              icon: "⚡",
            },
            {
              id: "SCENARIO_AUDITORIUM_SYMPOSIUM",
              title: "Mega Fest Takeover",
              subtitle: "Aarush/Milan national symposium blocks Main Audi",
              icon: "🎭",
            },
            {
              id: "SCENARIO_CUSTOM",
              title: "Custom Space Lockdown",
              subtitle: "Specify any venue for targeted simulation",
              icon: "🎯",
            },
          ].map((sc) => {
            const isSelected = activeScenario === sc.id;
            return (
              <div
                key={sc.id}
                onClick={() => setActiveScenario(sc.id)}
                style={{
                  padding: "16px",
                  borderRadius: "var(--radius-md)",
                  background: isSelected ? "rgba(37, 127, 249, 0.15)" : "var(--bg-surface-elevated)",
                  border: `1px solid ${isSelected ? "var(--primary-600)" : "var(--border-subtle)"}`,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "12px",
                  transition: "all var(--transition-fast)",
                }}
              >
                <span style={{ fontSize: "24px" }}>{sc.icon}</span>
                <div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: isSelected ? "var(--primary-400)" : "var(--text-main)" }}>
                    {sc.title}
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                    {sc.subtitle}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {activeScenario === "SCENARIO_CUSTOM" && (
          <div style={{ marginTop: "16px", paddingTop: "16px", borderTop: "1px solid var(--border-subtle)" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
              Select Space to Isolate:
            </label>
            <select
              value={customDisabledSpaceId}
              onChange={(e) => setCustomDisabledSpaceId(e.target.value)}
              style={{
                maxWidth: "400px",
                width: "100%",
                padding: "8px 12px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-main)",
                fontSize: "13px",
              }}
            >
              <option value="">-- Choose Venue --</option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.building?.name}) - {s.capacity} seats
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Simulation Results Section: BEFORE vs SIMULATION vs AFTER */}
      {loading ? (
        <LoadingSkeleton rows={4} height="100px" />
      ) : !simulationResults ? (
        <div
          style={{
            padding: "48px",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: "1px dashed var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
          }}
        >
          <div style={{ fontSize: "36px", marginBottom: "8px" }}>🧪</div>
          <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
            Ready to Run Simulation Engine
          </h3>
          <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--text-muted)" }}>
            Select a scenario above and execute the backend simulation engine to analyze cascading impacts and alternative reroutes.
          </p>
          <button
            onClick={executeSimulation}
            style={{
              padding: "10px 24px",
              borderRadius: "var(--radius-md)",
              background: "var(--primary-600)",
              color: "#fff",
              fontSize: "13px",
              fontWeight: 700,
            }}
          >
            Execute Scenario Analysis →
          </button>
        </div>
      ) : (
        <div>
          {/* Summary Strip */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginBottom: "28px",
            }}
          >
            <div style={{ padding: "18px", background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-lg)" }}>
              <div style={{ fontSize: "12px", color: "var(--text-dim)", fontWeight: 600 }}>Active Scenario</div>
              <div style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)", marginTop: "4px" }}>
                {simulationResults.scenario?.title}
              </div>
            </div>
            <div style={{ padding: "18px", background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-lg)" }}>
              <div style={{ fontSize: "12px", color: "var(--text-dim)", fontWeight: 600 }}>Disabled Spaces</div>
              <div style={{ fontSize: "24px", fontWeight: 800, color: "#f43f5e", marginTop: "4px" }}>
                {simulationResults.scenario?.disabledVenuesCount} venues
              </div>
            </div>
            <div style={{ padding: "18px", background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-lg)" }}>
              <div style={{ fontSize: "12px", color: "var(--text-dim)", fontWeight: 600 }}>Displaced Bookings</div>
              <div style={{ fontSize: "24px", fontWeight: 800, color: "#f59e0b", marginTop: "4px" }}>
                {simulationResults.cascadingImpactSummary?.affectedBookings} bookings
              </div>
            </div>
            <div style={{ padding: "18px", background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-lg)" }}>
              <div style={{ fontSize: "12px", color: "var(--text-dim)", fontWeight: 600 }}>Autonomous Recovery Rate</div>
              <div style={{ fontSize: "24px", fontWeight: 800, color: "#10b981", marginTop: "4px" }}>
                {simulationResults.after?.reroutingSuccessRate}
              </div>
            </div>
          </div>

          {/* 3-Stage Workflow: BEFORE -> SIMULATION -> AFTER */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "20px",
              marginBottom: "28px",
            }}
          >
            {/* STAGE 1: BEFORE */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
                <span style={{ fontSize: "14px", fontWeight: 800, color: "#10b981" }}>STAGE 1</span>
                <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>Baseline Operating State</span>
              </div>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "16px" }}>
                Nominal campus matrix before simulated anomaly.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px" }}>
                <div style={{ padding: "10px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)" }}>
                  ✓ {simulationResults.before?.totalActiveSpaces} Total operational spaces
                </div>
                <div style={{ padding: "10px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)" }}>
                  ✓ {simulationResults.before?.totalConfirmedBookings} Confirmed reservations active
                </div>
                <div style={{ padding: "10px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)" }}>
                  ✓ 0 Critical venue collisions
                </div>
              </div>
            </div>

            {/* STAGE 2: SIMULATION (SHOCK) */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid rgba(244, 63, 94, 0.4)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
                <span style={{ fontSize: "14px", fontWeight: 800, color: "#f43f5e" }}>STAGE 2</span>
                <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>Simulated Anomaly Shock</span>
              </div>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "16px" }}>
                {simulationResults.scenario?.explanation}
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px" }}>
                <div style={{ padding: "10px", background: "rgba(244, 63, 94, 0.12)", borderRadius: "var(--radius-md)", color: "#f43f5e", fontWeight: 600 }}>
                  ⚠️ {simulationResults.scenario?.disabledVenuesCount} venues taken offline
                </div>
                <div style={{ padding: "10px", background: "rgba(244, 63, 94, 0.12)", borderRadius: "var(--radius-md)", color: "#f43f5e", fontWeight: 600 }}>
                  ⚠️ {simulationResults.simulation?.affectedBookingsCount} active bookings displaced
                </div>
              </div>
            </div>

            {/* STAGE 3: AFTER (RESOLUTION) */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid rgba(16, 185, 129, 0.4)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
                <span style={{ fontSize: "14px", fontWeight: 800, color: "#10b981" }}>STAGE 3</span>
                <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>Autonomous Recovery Plan</span>
              </div>
              <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "16px" }}>
                Backend optimization engine evaluated remaining candidate spaces across adjacent blocks.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px" }}>
                <div style={{ padding: "10px", background: "rgba(16, 185, 129, 0.12)", borderRadius: "var(--radius-md)", color: "#10b981", fontWeight: 600 }}>
                  ✓ {simulationResults.after?.recoverableAutomaticallyCount} Bookings rerouted automatically
                </div>
                {simulationResults.after?.requiringAdminReviewCount > 0 && (
                  <div style={{ padding: "10px", background: "rgba(245, 158, 11, 0.12)", borderRadius: "var(--radius-md)", color: "#f59e0b", fontWeight: 600 }}>
                    ⚠️ {simulationResults.after?.requiringAdminReviewCount} Bookings require manual postponement
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Detailed Reroute Matrix */}
          {simulationResults.reroutingMatrix && simulationResults.reroutingMatrix.length > 0 && (
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
              }}
            >
              <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
                Autonomous Allocation Rerouting Matrix (Backend Derived)
              </h3>

              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {simulationResults.reroutingMatrix.map((r, i) => (
                  <div
                    key={i}
                    style={{
                      padding: "16px",
                      background: "var(--bg-surface-elevated)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "var(--radius-md)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>
                        {r.bookingTitle || "Booking #" + r.bookingId}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                        Original Venue: <strong>{r.originalSpace?.name}</strong> ({r.originalSpace?.building}) • Displaced Slot: {r.displacedSlot}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={{ fontSize: "18px" }}>➔</span>
                      {r.recommendedAlternative ? (
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: "13px", fontWeight: 700, color: "#10b981" }}>
                            Reassigned to: {r.recommendedAlternative.name}
                          </div>
                          <div style={{ fontSize: "11px", color: "var(--text-dim)" }}>
                            {r.recommendedAlternative.building} • Cap: {r.recommendedAlternative.capacity} seats ({r.confidence}% optimization score)
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#f43f5e" }}>
                          No alternative capacity available
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
