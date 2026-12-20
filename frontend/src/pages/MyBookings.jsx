import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import {
  PageHeader,
  StatusBadge,
  ProvenanceBadge,
  EmptyState,
  LoadingSkeleton,
  Tabs,
  Modal,
} from "../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function MyBookings() {
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [bookings, setBookings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [activeTab, setActiveTab] = useState("CONFIRMED");

  // Cancellation modal state
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  useEffect(() => {
    loadUserBookings();
  }, []);

  const loadUserBookings = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [bookRes, reqRes] = await Promise.all([
        fetch(`${API_URL}/api/bookings?myBookings=true`, { headers }),
        fetch(`${API_URL}/api/bookings/request`, { headers }),
      ]);
      const bookData = await bookRes.json();
      const reqData = await reqRes.json();
      setBookings(Array.isArray(bookData) ? bookData : []);
      setRequests(Array.isArray(reqData) ? reqData : []);
    } catch {
      setErrorMsg("Failed to synchronize your campus reservations.");
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteCancel = async () => {
    if (!cancellingBooking) return;
    setSubmittingCancel(true);
    try {
      const res = await fetch(`${API_URL}/api/bookings/${cancellingBooking.id}/cancel`, {
        method: "POST",
        headers,
        body: JSON.stringify({ reason: cancelReason || "User released reservation" }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`✅ Booking #${cancellingBooking.id} cancelled. Resource has been released back into the campus pool.`);
        setCancellingBooking(null);
        setCancelReason("");
        loadUserBookings();
        setTimeout(() => setStatusMsg(""), 6000);
      } else {
        setErrorMsg(data.message || "Failed to cancel booking.");
      }
    } catch {
      setErrorMsg("Network error while processing cancellation.");
    } finally {
      setSubmittingCancel(false);
    }
  };

  // Categorize bookings
  const confirmedList = bookings.filter((b) => b.status === "CONFIRMED");
  const pendingRequests = requests.filter((r) => r.status === "PENDING");
  const cancelledList = [
    ...bookings.filter((b) => b.status === "CANCELLED"),
    ...requests.filter((r) => r.status === "REJECTED"),
  ];

  const tabs = [
    { id: "CONFIRMED", label: "Confirmed Allocations", count: confirmedList.length },
    { id: "PENDING", label: "Pending Requests", count: pendingRequests.length },
    { id: "CANCELLED", label: "Cancelled & Declined", count: cancelledList.length },
  ];

  return (
    <AppShell>
      <PageHeader
        title="My Bookings & Reservations"
        subtitle="Manage your confirmed campus venue allocations, pending administrative requests, and resource releases."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRMIST Operations" />}
        actions={
          <div style={{ display: "flex", gap: "10px" }}>
            <Link
              to="/spaces"
              style={{
                padding: "8px 16px",
                borderRadius: "var(--radius-md)",
                background: "var(--primary-600)",
                color: "#fff",
                fontSize: "13px",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>+</span> Request New Resource
            </Link>
            <button
              onClick={loadUserBookings}
              style={{
                padding: "8px 14px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-main)",
                fontSize: "13px",
                fontWeight: 600,
              }}
            >
              🔄 Refresh
            </button>
          </div>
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

      {/* Tabs */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab Content */}
      {loading ? (
        <LoadingSkeleton rows={4} height="100px" />
      ) : activeTab === "CONFIRMED" ? (
        confirmedList.length === 0 ? (
          <EmptyState
            icon="📅"
            title="No Confirmed Allocations"
            message="You do not currently have any confirmed resource reservations on campus."
            action={
              <Link
                to="/spaces"
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--primary-600)",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                Discover Available Spaces
              </Link>
            }
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {confirmedList.map((b) => (
              <div
                key={b.id}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-lg)",
                  padding: "20px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "16px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                    <span style={{ fontSize: "17px", fontWeight: 800, color: "var(--text-main)" }}>
                      {b.title || b.space?.name}
                    </span>
                    <StatusBadge status="AVAILABLE" />
                    <span
                      style={{
                        fontSize: "11px",
                        padding: "2px 8px",
                        borderRadius: "var(--radius-full)",
                        background: "rgba(16, 185, 129, 0.15)",
                        color: "#10b981",
                        fontWeight: 700,
                      }}
                    >
                      CONFIRMED ALLOCATION
                    </span>
                  </div>
                  <div style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "4px" }}>
                    🏛️ <strong>{b.space?.name}</strong> • {b.space?.building?.name || "SRM Campus"} • Capacity: {b.space?.capacity}
                  </div>
                  <div style={{ fontSize: "13px", color: "var(--text-main)" }}>
                    🗓️ <strong>{b.date}</strong> | ⏰ <strong>{b.startTime} - {b.endTime}</strong>
                  </div>
                  {b.equipmentAllocations && b.equipmentAllocations.length > 0 && (
                    <div style={{ fontSize: "12px", color: "var(--text-dim)", marginTop: "6px" }}>
                      Allocated Equipment: {b.equipmentAllocations.map((ea) => `${ea.equipment?.name} (x${ea.quantity})`).join(", ")}
                    </div>
                  )}
                  <div style={{ fontSize: "11px", color: "var(--text-dim)", marginTop: "4px" }}>
                    Booking Ref: #{b.id} {b.bookingRequestId && `• Request ID: #${b.bookingRequestId}`}
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-end" }}>
                  <button
                    onClick={() => {
                      setCancellingBooking(b);
                      setCancelReason("");
                    }}
                    style={{
                      padding: "8px 16px",
                      borderRadius: "var(--radius-md)",
                      background: "#fff1f2",
                      border: "1px solid #fecdd3",
                      color: "#be123c",
                      fontSize: "13px",
                      fontWeight: 700,
                    }}
                  >
                    Release / Cancel Booking
                  </button>
                  <ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRMIST Resource Registry" />
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeTab === "PENDING" ? (
        pendingRequests.length === 0 ? (
          <EmptyState
            icon="⏳"
            title="No Pending Requests"
            message="You have no requests currently awaiting administrator review."
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {pendingRequests.map((r) => (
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
                  gap: "16px",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                    <span style={{ fontSize: "17px", fontWeight: 800, color: "var(--text-main)" }}>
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
                      PENDING GOVERNANCE
                    </span>
                  </div>
                  <div style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "4px" }}>
                    Target Space: <strong>{r.space?.name}</strong> • {r.space?.building?.name || "SRM Campus"}
                  </div>
                  <div style={{ fontSize: "13px", color: "var(--text-main)" }}>
                    🗓️ <strong>{r.eventDate}</strong> | ⏰ <strong>{r.startTime} - {r.endTime}</strong> • Expected Attendees: {r.expectedAttendees}
                  </div>
                  {r.description && (
                    <div style={{ fontSize: "12px", color: "var(--text-dim)", marginTop: "4px", fontStyle: "italic" }}>
                      "{r.description}"
                    </div>
                  )}
                  <div style={{ fontSize: "11px", color: "var(--text-dim)", marginTop: "4px" }}>
                    Request ID: #{r.id} • Created: {new Date(r.createdAt).toLocaleDateString()}
                  </div>
                </div>

                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "12px", color: "#f59e0b", fontWeight: 600 }}>
                    In Admin Review Queue
                  </div>
                  <div style={{ fontSize: "11px", color: "var(--text-dim)", marginTop: "4px" }}>
                    Automatic conflict detection passed
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Cancelled / Rejected Tab */
        cancelledList.length === 0 ? (
          <EmptyState
            icon="📋"
            title="No Cancelled or Rejected Records"
            message="Your reservation history does not contain any cancelled bookings or rejected requests."
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {cancelledList.map((item, idx) => {
              const isReq = Boolean(item.eventDate);
              return (
                <div
                  key={idx}
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "var(--radius-lg)",
                    padding: "20px",
                    opacity: 0.8,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                        <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-main)" }}>
                          {item.title || item.space?.name}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            padding: "2px 8px",
                            borderRadius: "var(--radius-full)",
                            background: "rgba(244, 63, 94, 0.12)",
                            color: "#f43f5e",
                            fontWeight: 700,
                          }}
                        >
                          {item.status || "CANCELLED"}
                        </span>
                      </div>
                      <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                        {item.space?.name} • Date: {item.date || item.eventDate} ({item.startTime} - {item.endTime})
                      </div>
                      {item.rejectionReason && (
                        <div style={{ fontSize: "12px", color: "#f43f5e", marginTop: "6px" }}>
                          Reason: {item.rejectionReason}
                        </div>
                      )}
                    </div>
                    <span style={{ fontSize: "12px", color: "var(--text-dim)" }}>
                      Ref #{item.id}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Cancellation Confirmation Modal */}
      <Modal
        isOpen={Boolean(cancellingBooking)}
        onClose={() => setCancellingBooking(null)}
        title="Confirm Cancellation & Resource Release"
        maxWidth="500px"
      >
        {cancellingBooking && (
          <div>
            <p style={{ margin: "0 0 16px", fontSize: "14px", color: "var(--text-main)" }}>
              Are you sure you want to cancel the reservation for <strong>{cancellingBooking.space?.name}</strong> on{" "}
              <strong>{cancellingBooking.date}</strong> ({cancellingBooking.startTime} - {cancellingBooking.endTime})?
            </p>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--text-muted)" }}>
              This will immediately release the time slot and return any allocated equipment to the campus pool. An audit log entry will be recorded.
            </p>

            <div style={{ marginBottom: "20px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
                Reason for Cancellation (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Event postponed, seminar moved online..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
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
                onClick={() => setCancellingBooking(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-surface-elevated)",
                  color: "var(--text-muted)",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                Keep Booking
              </button>
              <button
                onClick={handleExecuteCancel}
                disabled={submittingCancel}
                style={{
                  padding: "8px 20px",
                  borderRadius: "var(--radius-md)",
                  background: "#f43f5e",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                {submittingCancel ? "Releasing Space..." : "Yes, Release Space"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
