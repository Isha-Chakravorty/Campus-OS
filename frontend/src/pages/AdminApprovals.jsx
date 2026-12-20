import React, { useState, useEffect } from "react";
import AppShell from "../components/AppShell";
import {
  PageHeader,
  ProvenanceBadge,
  EmptyState,
  LoadingSkeleton,
  Modal,
} from "../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AdminApprovals() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Reject modal state
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    loadApprovals();
  }, []);

  const loadApprovals = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/api/approvals?status=PENDING`, { headers });
      const data = await res.json();
      setRequests(data.requests || []);
    } catch {
      setErrorMsg("Failed to synchronize administrative approval queue.");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    setSubmittingAction(true);
    try {
      const res = await fetch(`${API_URL}/api/approvals/${id}/approve`, {
        method: "POST",
        headers,
        body: JSON.stringify({ remarks: "Approved by Campus Operations Administrator" }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`✅ Request #${id} approved! Confirmed booking generated and calendar locked.`);
        loadApprovals();
        setTimeout(() => setStatusMsg(""), 5000);
      } else {
        setErrorMsg(data.message || "Approval failed.");
      }
    } catch {
      setErrorMsg("Network error during approval dispatch.");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleExecuteReject = async () => {
    if (!rejectingId) return;
    if (!rejectReason.trim()) {
      alert("Please specify a reason for rejecting this reservation request.");
      return;
    }
    setSubmittingAction(true);
    try {
      const res = await fetch(`${API_URL}/api/approvals/${rejectingId}/reject`, {
        method: "POST",
        headers,
        body: JSON.stringify({ remarks: rejectReason }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`❌ Request #${rejectingId} rejected. Reason logged in audit records.`);
        setRejectingId(null);
        setRejectReason("");
        loadApprovals();
        setTimeout(() => setStatusMsg(""), 5000);
      } else {
        setErrorMsg(data.message || "Rejection failed.");
      }
    } catch {
      setErrorMsg("Network error during rejection dispatch.");
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Admin Governance & Approval Center"
        subtitle="Review, audit, and approve ad-hoc campus venue and equipment reservations across SRM Kattankulathur."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRM Governance Portal" />}
        actions={
          <button
            onClick={loadApprovals}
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
            <span>🔄</span> Refresh Queue
          </button>
        }
      />

      {statusMsg && (
        <div
          style={{
            padding: "14px 20px",
            borderRadius: "var(--radius-md)",
            background: "rgba(16, 185, 129, 0.15)",
            border: "1px solid rgba(16, 185, 129, 0.3)",
            color: "#10b981",
            fontWeight: 600,
            fontSize: "14px",
            marginBottom: "20px",
          }}
        >
          {statusMsg}
        </div>
      )}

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
        <LoadingSkeleton rows={4} height="120px" />
      ) : requests.length === 0 ? (
        <EmptyState
          icon="🛡️"
          title="Approval Queue Clean"
          message="No pending booking requests require administrative action at this time."
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {requests.map((r) => (
            <div
              key={r.id}
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "var(--radius-lg)",
                padding: "20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "20px",
              }}
            >
              <div style={{ flex: 1, minWidth: "300px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                  <span style={{ fontSize: "18px", fontWeight: 800, color: "var(--text-main)" }}>
                    {r.title}
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      padding: "2px 8px",
                      borderRadius: "var(--radius-full)",
                      background: "rgba(245, 158, 11, 0.15)",
                      color: "#f59e0b",
                      fontWeight: 700,
                      border: "1px solid rgba(245, 158, 11, 0.3)",
                    }}
                  >
                    PENDING APPROVAL
                  </span>
                </div>

                <div style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "4px" }}>
                  Requester: <strong>{r.user?.name}</strong> ({r.user?.role} • {r.user?.email})
                </div>

                <div style={{ fontSize: "14px", color: "var(--text-main)", marginBottom: "6px" }}>
                  🏛️ Resource: <strong>{r.space?.name}</strong> ({r.space?.building?.name || "SRM Campus"})
                </div>

                <div style={{ display: "flex", gap: "16px", fontSize: "13px", color: "var(--text-muted)", flexWrap: "wrap" }}>
                  <span>🗓️ Date: <strong>{r.eventDate}</strong></span>
                  <span>⏰ Slot: <strong>{r.startTime} - {r.endTime}</strong></span>
                  <span>👥 Attendees: <strong>{r.expectedAttendees}</strong> (Venue Cap: {r.space?.capacity})</span>
                </div>

                {r.description && (
                  <div style={{ fontSize: "12px", color: "var(--text-dim)", marginTop: "8px", fontStyle: "italic", background: "var(--bg-surface-elevated)", padding: "8px 12px", borderRadius: "var(--radius-sm)" }}>
                    "{r.description}"
                  </div>
                )}

                {r.equipmentAllocations && r.equipmentAllocations.length > 0 && (
                  <div style={{ fontSize: "12px", color: "#06b6d4", marginTop: "6px", fontWeight: 600 }}>
                    Requested Equipment: {r.equipmentAllocations.map((ea) => `${ea.equipment?.name} (x${ea.quantity})`).join(", ")}
                  </div>
                )}

                <div style={{ fontSize: "11px", color: "var(--text-dim)", marginTop: "6px" }}>
                  Request ID: #{r.id} • Submitted: {new Date(r.createdAt).toLocaleString()}
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "160px" }}>
                <button
                  onClick={() => handleApprove(r.id)}
                  disabled={submittingAction}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "var(--radius-md)",
                    background: "#10b981",
                    color: "#fff",
                    fontSize: "13px",
                    fontWeight: 700,
                    border: "none",
                  }}
                >
                  ✓ Approve Request
                </button>
                <button
                  onClick={() => {
                    setRejectingId(r.id);
                    setRejectReason("");
                  }}
                  disabled={submittingAction}
                  style={{
                    padding: "8px 18px",
                    borderRadius: "var(--radius-md)",
                    background: "#fff1f2",
                    border: "1px solid #fecdd3",
                    color: "#be123c",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  ✕ Reject / Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reject Modal */}
      <Modal
        isOpen={Boolean(rejectingId)}
        onClose={() => setRejectingId(null)}
        title={`Reject Reservation Request #${rejectingId}`}
        maxWidth="500px"
      >
        <div>
          <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--text-muted)" }}>
            Please state the institutional justification for rejecting this booking request. This remark will be sent to the requester and recorded in the immutable audit log.
          </p>

          <div style={{ marginBottom: "20px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
              Rejection Justification *
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Mandatory departmental maintenance scheduled, alternative auditorium assigned..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-main)",
                fontSize: "13px",
              }}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button
              onClick={() => setRejectingId(null)}
              style={{
                padding: "8px 16px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                color: "var(--text-muted)",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleExecuteReject}
              disabled={submittingAction}
              style={{
                padding: "8px 20px",
                borderRadius: "var(--radius-md)",
                background: "#f43f5e",
                color: "#fff",
                fontSize: "13px",
                fontWeight: 700,
              }}
            >
              {submittingAction ? "Processing..." : "Confirm Rejection"}
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
