import React, { useState, useEffect } from "react";
import AppShell from "../../components/AppShell";
import {
  PageHeader,
  ProvenanceBadge,
  EmptyState,
  LoadingSkeleton,
} from "../../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AuditTrail() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  useEffect(() => {
    loadAuditLogs();
  }, []);

  const loadAuditLogs = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/api/audit`, { headers });
      const data = await res.json();
      setLogs(Array.isArray(data) ? data : (data.logs || []));
    } catch {
      setErrorMsg("Failed to synchronize campus audit trail.");
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = actionFilter ? logs.filter((l) => l.action === actionFilter) : logs;

  const getActionColor = (action) => {
    if (action.includes("APPROVED")) return "#10b981";
    if (action.includes("REJECTED") || action.includes("CANCEL")) return "#f43f5e";
    if (action.includes("CREATED")) return "#257ff9";
    return "var(--primary-400)";
  };

  return (
    <AppShell>
      <PageHeader
        title="Campus Audit Log & Provenance Trail"
        subtitle="Cryptographically tracked immutable event ledger of resource booking requests, approvals, releases, and system operations."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRM Governance Ledger" />}
        actions={
          <button
            onClick={loadAuditLogs}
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
            <span>🔄</span> Refresh Logs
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

      {/* Filter by action */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-lg)",
          padding: "14px 20px",
          marginBottom: "20px",
          display: "flex",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-main)" }}>Filter Action:</span>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          style={{
            padding: "6px 12px",
            borderRadius: "var(--radius-md)",
            background: "var(--bg-surface-elevated)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-main)",
            fontSize: "13px",
          }}
        >
          <option value="">All Institutional Events ({logs.length})</option>
          <option value="REQUEST_CREATED">REQUEST_CREATED</option>
          <option value="REQUEST_APPROVED">REQUEST_APPROVED</option>
          <option value="REQUEST_REJECTED">REQUEST_REJECTED</option>
          <option value="BOOKING_CANCELLED">BOOKING_CANCELLED</option>
          <option value="SPACE_CREATED">SPACE_CREATED</option>
        </select>
        {actionFilter && (
          <button
            onClick={() => setActionFilter("")}
            style={{
              background: "none",
              color: "var(--primary-400)",
              fontSize: "12px",
              fontWeight: 600,
              padding: 0,
            }}
          >
            Clear
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} height="70px" />
      ) : filteredLogs.length === 0 ? (
        <EmptyState icon="📜" title="No Audit Records" message="No administrative log entries recorded in this view." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {filteredLogs.map((log) => {
            const actionColor = getActionColor(log.action);
            const metadataStr =
              typeof log.metadata === "object"
                ? JSON.stringify(log.metadata)
                : log.metadata || "{}";

            return (
              <div
                key={log.id}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  padding: "16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 800,
                        padding: "2px 8px",
                        borderRadius: "var(--radius-full)",
                        background: `${actionColor}20`,
                        border: `1px solid ${actionColor}50`,
                        color: actionColor,
                      }}
                    >
                      {log.action}
                    </span>
                    <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)" }}>
                      Entity: {log.entity} #{log.entityId}
                    </span>
                  </div>

                  <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    Actor: <strong>{log.actor?.name || "System"}</strong> ({log.actor?.role || "AUTO"} • {log.actor?.email || "internal"})
                  </div>

                  {log.metadata && (
                    <div style={{ fontSize: "11px", color: "var(--text-dim)", fontFamily: "monospace", marginTop: "4px" }}>
                      Payload: {metadataStr}
                    </div>
                  )}
                </div>

                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "12px", color: "var(--text-dim)", fontWeight: 600 }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </div>
                  <div style={{ fontSize: "10px", color: "var(--text-dim)", marginTop: "2px" }}>
                    Entry Hash: #LOG-{log.id}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
