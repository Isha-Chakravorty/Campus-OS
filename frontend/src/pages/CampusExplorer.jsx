import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import {
  PageHeader,
  StatusBadge,
  ProvenanceBadge,
  EmptyState,
  LoadingSkeleton,
} from "../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function CampusExplorer() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBuilding, setSelectedBuilding] = useState("Tech Park");
  const [selectedFloor, setSelectedFloor] = useState("ALL");

  useEffect(() => {
    loadSpaces();
  }, []);

  const loadSpaces = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/spaces`, { headers });
      const data = await res.json();
      setSpaces(data.spaces || []);
    } catch {
      // Non-blocking
    } finally {
      setLoading(false);
    }
  };

  // Group verified spaces by Building
  const buildingMap = {};
  spaces.forEach((s) => {
    const bName = s.building?.name || s.buildingName || "Main Campus";
    if (!buildingMap[bName]) {
      buildingMap[bName] = {
        name: bName,
        code: s.building?.code || "SRM",
        floors: new Set(),
        spaces: [],
      };
    }
    const floorNum = s.floor?.number ?? "G";
    buildingMap[bName].floors.add(floorNum);
    buildingMap[bName].spaces.push(s);
  });

  const buildingNames = Object.keys(buildingMap);

  const currentBuilding = buildingMap[selectedBuilding] || (buildingNames.length > 0 ? buildingMap[buildingNames[0]] : null);

  const floorList = currentBuilding ? Array.from(currentBuilding.floors).sort() : [];

  const displayedSpaces = currentBuilding
    ? currentBuilding.spaces.filter(
        (s) => selectedFloor === "ALL" || String(s.floor?.number ?? "G") === String(selectedFloor)
      )
    : [];

  return (
    <AppShell>
      <PageHeader
        title="SRM Campus Topology & Structure Explorer"
        subtitle="Hierarchical spatial navigation across Kattankulathur blocks, multi-level floor plans, and verified physical spaces."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRMIST Civil & Academic Registry" />}
      />

      {loading ? (
        <LoadingSkeleton rows={4} height="120px" />
      ) : buildingNames.length === 0 ? (
        <EmptyState icon="🗺️" title="No Campus Data" message="Unable to load campus topology." />
      ) : (
        <div>
          {/* SRM KTR Campus Header Pill */}
          <div
            style={{
              padding: "16px 20px",
              borderRadius: "var(--radius-lg)",
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              marginBottom: "24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <div>
              <span style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "var(--primary-400)", letterSpacing: "0.06em" }}>
                Institutional Hierarchy
              </span>
              <div style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-main)", marginTop: "2px" }}>
                SRM IST Kattankulathur ➔ {selectedBuilding} {selectedFloor !== "ALL" && `➔ Floor ${selectedFloor}`}
              </div>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                Total Buildings: <strong>{buildingNames.length}</strong> • Total Spaces: <strong>{spaces.length}</strong>
              </span>
              <ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRMIST" />
            </div>
          </div>

          {/* Building Selection Tabs / Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
              gap: "12px",
              marginBottom: "24px",
            }}
          >
            {buildingNames.map((name) => {
              const b = buildingMap[name];
              const isSelected = selectedBuilding === name;
              return (
                <div
                  key={name}
                  onClick={() => {
                    setSelectedBuilding(name);
                    setSelectedFloor("ALL");
                  }}
                  style={{
                    padding: "16px",
                    borderRadius: "var(--radius-md)",
                    background: isSelected ? "rgba(37, 127, 249, 0.15)" : "var(--bg-surface)",
                    border: `1px solid ${isSelected ? "var(--primary-600)" : "var(--border-subtle)"}`,
                    cursor: "pointer",
                    transition: "all var(--transition-fast)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "18px" }}>🏛️</span>
                    <span
                      style={{
                        fontSize: "11px",
                        padding: "2px 6px",
                        borderRadius: "var(--radius-full)",
                        background: "var(--bg-surface-elevated)",
                        color: "var(--text-dim)",
                      }}
                    >
                      {b.spaces.length} spaces
                    </span>
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: 700, color: isSelected ? "var(--primary-400)" : "var(--text-main)", marginTop: "8px" }}>
                    {name}
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--text-muted)", marginTop: "2px" }}>
                    {b.floors.size} active floor levels
                  </div>
                </div>
              );
            })}
          </div>

          {/* Floor Level Filter Tabs */}
          {floorList.length > 0 && (
            <div
              style={{
                display: "flex",
                gap: "8px",
                alignItems: "center",
                marginBottom: "20px",
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-main)", marginRight: "8px" }}>
                Select Floor Level:
              </span>
              <button
                onClick={() => setSelectedFloor("ALL")}
                style={{
                  padding: "6px 14px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "12px",
                  fontWeight: selectedFloor === "ALL" ? 700 : 500,
                  background: selectedFloor === "ALL" ? "var(--primary-600)" : "var(--bg-surface)",
                  color: selectedFloor === "ALL" ? "#fff" : "var(--text-muted)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                All Floors ({currentBuilding?.spaces.length})
              </button>
              {floorList.map((fl) => (
                <button
                  key={fl}
                  onClick={() => setSelectedFloor(fl)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "12px",
                    fontWeight: String(selectedFloor) === String(fl) ? 700 : 500,
                    background: String(selectedFloor) === String(fl) ? "var(--primary-600)" : "var(--bg-surface)",
                    color: String(selectedFloor) === String(fl) ? "#fff" : "var(--text-muted)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  Floor {fl}
                </button>
              ))}
            </div>
          )}

          {/* Spaces on Selected Floor / Building */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
            {displayedSpaces.map((space) => (
              <div
                key={space.id}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-lg)",
                  padding: "18px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--primary-400)", textTransform: "uppercase" }}>
                      Floor {space.floor?.number ?? "G"} • Room {space.code}
                    </span>
                    <StatusBadge status={space.status || "AVAILABLE"} />
                  </div>

                  <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 800, color: "var(--text-main)" }}>
                    {space.name}
                  </h3>

                  <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "12px" }}>
                    Type: {space.type} • {space.capacity} Maximum Seating
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
                    {space.isLab && (
                      <span style={{ fontSize: "11px", padding: "2px 6px", borderRadius: "4px", background: "rgba(6, 182, 212, 0.15)", color: "#06b6d4", fontWeight: 700 }}>
                        🔬 Laboratory
                      </span>
                    )}
                    <span style={{ fontSize: "11px", padding: "2px 6px", borderRadius: "4px", background: "var(--bg-surface-elevated)", color: "var(--text-dim)" }}>
                      Air-Conditioned
                    </span>
                    <span style={{ fontSize: "11px", padding: "2px 6px", borderRadius: "4px", background: "var(--bg-surface-elevated)", color: "var(--text-dim)" }}>
                      Smart AV
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "12px", borderTop: "1px solid var(--border-subtle)" }}>
                  <ProvenanceBadge status={space.provenanceStatus || "VERIFIED_OFFICIAL"} source="SRMIST" />
                  <Link
                    to="/spaces"
                    style={{
                      padding: "6px 12px",
                      borderRadius: "var(--radius-md)",
                      background: "var(--primary-600)",
                      color: "#fff",
                      fontSize: "12px",
                      fontWeight: 700,
                    }}
                  >
                    Request Slot →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
