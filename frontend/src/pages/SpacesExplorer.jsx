import React, { useState, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import {
  PageHeader,
  StatusBadge,
  ProvenanceBadge,
  EmptyState,
  LoadingSkeleton,
  ConflictAlert,
  AlternativeResourceCard,
  Modal,
} from "../components/common/UIComponents";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const parseFacilities = (fac) => {
  if (Array.isArray(fac)) return fac;
  if (!fac || typeof fac !== "string") return [];
  try {
    const parsed = JSON.parse(fac);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return fac.split(",").map((s) => s.trim()).filter(Boolean);
};

export default function SpacesExplorer() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  // Data states
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBuilding, setFilterBuilding] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterLabOnly, setFilterLabOnly] = useState(false);
  const [minCapacity, setMinCapacity] = useState("");
  const [selectedFacility, setSelectedFacility] = useState("");
  const [filterDate, setFilterDate] = useState("2026-10-25");
  const [filterStart, setFilterStart] = useState("10:00");
  const [filterEnd, setFilterEnd] = useState("12:00");

  // Smart Match Intelligence state
  const [smartMatching, setSmartMatching] = useState(false);
  const [smartMatchResult, setSmartMatchResult] = useState(null);

  // Selection & Modal states
  const [selectedSpaceDetail, setSelectedSpaceDetail] = useState(null);
  const [bookingWizardOpen, setBookingWizardOpen] = useState(false);
  const [targetSpace, setTargetSpace] = useState(null);

  // 7-Step Booking Wizard State
  const [wizardStep, setWizardStep] = useState(1);
  const [bookingData, setBookingData] = useState({
    title: "",
    description: "",
    eventDate: "2026-10-25",
    startTime: "10:00",
    endTime: "12:00",
    expectedAttendees: 60,
    requiredEquipment: [],
  });
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityResult, setAvailabilityResult] = useState(null);
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Load spaces
  useEffect(() => {
    loadSpaces();
  }, [filterBuilding, filterType, minCapacity, filterLabOnly]);

  const targetId = id || searchParams.get("selected");
  useEffect(() => {
    if (targetId && spaces.length > 0) {
      const found = spaces.find((s) => String(s.id) === String(targetId) || s.code === targetId);
      if (found) setSelectedSpaceDetail(found);
    }
  }, [targetId, spaces]);

  const loadSpaces = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const params = new URLSearchParams();
      if (filterBuilding) params.append("building", filterBuilding);
      if (filterType) params.append("type", filterType);
      if (minCapacity) params.append("minCapacity", minCapacity);
      if (filterLabOnly) params.append("isLab", "true");

      const res = await fetch(`${API_URL}/api/spaces?${params.toString()}`, { headers });
      const data = await res.json();
      setSpaces(data.spaces || []);
    } catch {
      setErrorMsg("Failed to connect to campus resource registry.");
    } finally {
      setLoading(false);
    }
  };

  // Run Smart Match Optimization Engine
  const handleRunSmartMatch = async () => {
    setSmartMatching(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_URL}/api/intelligence/recommend`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          eventDate: filterDate,
          startTime: filterStart,
          endTime: filterEnd,
          expectedAttendees: parseInt(minCapacity, 10) || 60,
          spaceType: filterType || null,
          requiredFacilities: selectedFacility ? [selectedFacility] : [],
          preferredBuilding: filterBuilding || null,
          limit: 4,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSmartMatchResult(data);
      } else {
        setErrorMsg(data.message || "Smart match engine failed.");
      }
    } catch {
      setErrorMsg("Connection error while running optimization engine.");
    } finally {
      setSmartMatching(false);
    }
  };

  // Filtered spaces by search query & facilities locally for responsiveness
  const filteredSpaces = spaces.filter((space) => {
    const matchesSearch =
      !searchQuery ||
      space.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      space.building?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      space.code?.toLowerCase().includes(searchQuery.toLowerCase());

    const facilitiesArr = parseFacilities(space.facilities);

    const matchesFacility =
      !selectedFacility ||
      facilitiesArr.some((f) => f.toLowerCase().includes(selectedFacility.toLowerCase()));

    return matchesSearch && matchesFacility;
  });

  // Open multi-step booking wizard for a specific space
  const startBooking = (space) => {
    setTargetSpace(space);
    setBookingData((prev) => ({
      ...prev,
      eventDate: filterDate || "2026-10-25",
      startTime: filterStart || "10:00",
      endTime: filterEnd || "12:00",
      expectedAttendees: Math.min(space.capacity || 50, 60),
    }));
    setWizardStep(1);
    setAvailabilityResult(null);
    setBookingWizardOpen(true);
  };

  // Perform availability check & smart conflict resolution (Step 6)
  const runAvailabilityCheck = async (spaceToTest = targetSpace) => {
    if (!spaceToTest) return;
    setCheckingAvailability(true);
    setAvailabilityResult(null);
    try {
      // Step 1: Direct availability check
      const res = await fetch(`${API_URL}/api/spaces/${spaceToTest.id}/check-availability`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          eventDate: bookingData.eventDate,
          startTime: bookingData.startTime,
          endTime: bookingData.endTime,
          expectedAttendees: parseInt(bookingData.expectedAttendees, 10) || 0,
        }),
      });
      const data = await res.json();

      if (!data.available) {
        // Query the intelligence conflict resolution service for smart ranked alternatives with reasons
        const conflictRes = await fetch(`${API_URL}/api/intelligence/resolve-conflict`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            spaceId: spaceToTest.id,
            eventDate: bookingData.eventDate,
            startTime: bookingData.startTime,
            endTime: bookingData.endTime,
            expectedAttendees: parseInt(bookingData.expectedAttendees, 10) || 0,
          }),
        });
        const conflictData = await conflictRes.json();
        setAvailabilityResult({
          ...data,
          actionableAdvice: conflictData.actionableAdvice,
          smartAlternatives: conflictData.alternatives || [],
        });
      } else {
        setAvailabilityResult(data);
      }
    } catch {
      setAvailabilityResult({ available: false, reason: "Network check failed." });
    } finally {
      setCheckingAvailability(false);
    }
  };

  // Submit Final Booking Request (Step 7)
  const submitBookingRequest = async () => {
    if (!targetSpace) return;
    setSubmittingBooking(true);
    try {
      const res = await fetch(`${API_URL}/api/bookings/request`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          title: bookingData.title,
          description: bookingData.description,
          spaceId: targetSpace.id,
          eventDate: bookingData.eventDate,
          startTime: bookingData.startTime,
          endTime: bookingData.endTime,
          expectedAttendees: parseInt(bookingData.expectedAttendees, 10) || 0,
          requiredEquipment: bookingData.requiredEquipment,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBookingWizardOpen(false);
        setSuccessToast(`Booking request for ${targetSpace.name} submitted successfully! Queued for administrative approval.`);
        setTimeout(() => setSuccessToast(""), 5000);
      } else {
        setErrorMsg(data.message || "Failed to submit booking request.");
      }
    } catch {
      setErrorMsg("Connection error while submitting request.");
    } finally {
      setSubmittingBooking(false);
    }
  };

  return (
    <AppShell>
      {/* Page Header */}
      <PageHeader
        title="SRM Campus Resource Explorer"
        subtitle="Explore official venues, computational labs, and specialized infrastructure with AI-Powered Smart Match optimization."
        badge={<ProvenanceBadge status="VERIFIED_OFFICIAL" source="SRMIST KTR Campus Registry" />}
        actions={
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              onClick={handleRunSmartMatch}
              disabled={smartMatching}
              style={{
                padding: "8px 16px",
                borderRadius: "var(--radius-md)",
                backgroundColor: "#2563eb",
                backgroundImage: "linear-gradient(135deg, #257ff9, #06b6d4)",
                color: "#ffffff",
                fontSize: "13px",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 2px 10px rgba(37, 127, 249, 0.3)",
                border: "none",
              }}
            >
              <span>✨</span>
              <span>{smartMatching ? "Optimizing..." : "Run Smart Match"}</span>
            </button>
            <button
              onClick={() => {
                setSmartMatchResult(null);
                loadSpaces();
              }}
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
              <span>🔄</span> Refresh
            </button>
          </div>
        }
      />

      {/* Notifications / Toast */}
      {successToast && (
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
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <span>✅</span>
          <span>{successToast}</span>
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

      {/* SMART MATCH INTELLIGENCE BANNER */}
      {smartMatchResult && (
        <div
          style={{
            padding: "20px",
            borderRadius: "var(--radius-lg)",
            background: "linear-gradient(135deg, rgba(37, 127, 249, 0.15), rgba(6, 182, 212, 0.15))",
            border: "1px solid rgba(37, 127, 249, 0.4)",
            marginBottom: "24px",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <span style={{ fontSize: "18px" }}>🏆</span>
                <span style={{ fontSize: "15px", fontWeight: 800, color: "var(--primary-700, #1d4ed8)" }}>
                  AI SMART MATCH RESULT: {smartMatchResult.bestMatch?.resource?.name || "Recommended Space"}
                </span>
                <span
                  style={{
                    padding: "2px 10px",
                    borderRadius: "var(--radius-full)",
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    color: "#047857",
                    fontSize: "12px",
                    fontWeight: 800,
                  }}
                >
                  {smartMatchResult.bestMatch?.score}% OPTIMIZATION SCORE
                </span>
              </div>
              <p style={{ margin: "0 0 10px", fontSize: "13px", color: "var(--text-main)" }}>
                {smartMatchResult.explanationSummary}
              </p>

              {smartMatchResult.bestMatch?.reasons && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {smartMatchResult.bestMatch.reasons.map((r, i) => (
                    <span
                      key={i}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "4px",
                        background: "#f1f5f9",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#334155",
                      }}
                    >
                      ✓ {r}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              {smartMatchResult.bestMatch && (
                <button
                  onClick={() => startBooking(smartMatchResult.bestMatch.resource)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "var(--radius-md)",
                    backgroundColor: "#2563eb",
                    backgroundImage: "linear-gradient(135deg, #257ff9, #06b6d4)",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 700,
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  Request Best Match →
                </button>
              )}
              <button
                onClick={() => setSmartMatchResult(null)}
                style={{
                  background: "#ffffff",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-main)",
                  fontSize: "13px",
                  fontWeight: 600,
                  padding: "8px 14px",
                  borderRadius: "var(--radius-md)",
                  cursor: "pointer",
                }}
              >
                ✕ Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Dual-Panel Explorer Layout */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "280px 1fr",
          gap: "24px",
          alignItems: "start",
        }}
      >
        {/* LEFT: Filter Panel */}
        <aside
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "var(--radius-lg)",
            padding: "20px",
            position: "sticky",
            top: "80px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--text-main)" }}>
              Filter Spaces
            </h3>
            <button
              onClick={() => {
                setFilterBuilding("");
                setFilterType("");
                setFilterLabOnly(false);
                setMinCapacity("");
                setSelectedFacility("");
                setSearchQuery("");
                setSmartMatchResult(null);
              }}
              style={{
                background: "none",
                color: "var(--primary-600)",
                fontSize: "12px",
                fontWeight: 700,
                padding: 0,
                border: "none",
                cursor: "pointer",
              }}
            >
              Reset
            </button>
          </div>

          {/* Smart Match CTA in sidebar */}
          <button
            onClick={handleRunSmartMatch}
            disabled={smartMatching}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "#2563eb",
              backgroundImage: "linear-gradient(135deg, #257ff9, #06b6d4)",
              color: "#ffffff",
              fontSize: "13px",
              fontWeight: 800,
              marginBottom: "16px",
              border: "none",
              cursor: "pointer",
            }}
          >
            {smartMatching ? "Calculating Match..." : "⚡ Run Smart Match"}
          </button>

          {/* Building Filter */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
              SRM Campus Building
            </label>
            <select
              value={filterBuilding}
              onChange={(e) => setFilterBuilding(e.target.value)}
              style={{
                width: "100%",
                padding: "8px 12px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-main)",
                fontSize: "13px",
              }}
            >
              <option value="">All Buildings</option>
              <option value="Tech Park">Tech Park (TP)</option>
              <option value="University Building">University Building (UB)</option>
              <option value="Bioengineering Block">Bioengineering Block (BIO)</option>
              <option value="Architecture & Civil Block">Architecture & Civil (ARC)</option>
              <option value="Management Block">Management Block (SBM)</option>
              <option value="Electrical & Sciences Block">Electrical & Sciences (ESB)</option>
            </select>
          </div>

          {/* Space Type */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
              Resource Type
            </label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              style={{
                width: "100%",
                padding: "8px 12px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-main)",
                fontSize: "13px",
              }}
            >
              <option value="">All Types</option>
              <option value="AUDITORIUM">Auditorium</option>
              <option value="SEMINAR_HALL">Seminar Hall</option>
              <option value="LECTURE_HALL">Lecture Hall</option>
              <option value="COMPUTER_LAB">Computer Lab</option>
              <option value="RESEARCH_LAB">Research Lab</option>
              <option value="CLASSROOM">Smart Classroom</option>
              <option value="MEETING_ROOM">Meeting Room</option>
            </select>
          </div>

          {/* Min Capacity */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
              Minimum Seating Capacity: {minCapacity ? `${minCapacity} seats` : "Any"}
            </label>
            <input
              type="range"
              min="0"
              max="4000"
              step="50"
              value={minCapacity || 0}
              onChange={(e) => setMinCapacity(e.target.value > 0 ? e.target.value : "")}
              style={{ width: "100%", accentColor: "var(--primary-600)" }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "var(--text-dim)" }}>
              <span>0</span>
              <span>1000</span>
              <span>2500</span>
              <span>4000+</span>
            </div>
          </div>

          {/* Laboratory Only Toggle */}
          <div style={{ marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
            <input
              type="checkbox"
              id="labToggle"
              checked={filterLabOnly}
              onChange={(e) => setFilterLabOnly(e.target.checked)}
              style={{ width: "16px", height: "16px", accentColor: "var(--primary-600)" }}
            />
            <label htmlFor="labToggle" style={{ fontSize: "13px", color: "var(--text-main)", fontWeight: 600, cursor: "pointer" }}>
              🔬 Laboratories Only
            </label>
          </div>

          {/* Facilities Filter */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
              Required Facility
            </label>
            <select
              value={selectedFacility}
              onChange={(e) => setSelectedFacility(e.target.value)}
              style={{
                width: "100%",
                padding: "8px 12px",
                borderRadius: "var(--radius-md)",
                background: "var(--bg-surface-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-main)",
                fontSize: "13px",
              }}
            >
              <option value="">Any Facilities</option>
              <option value="Audio">Audio / PA System</option>
              <option value="Projector">Laser / 4K Projector</option>
              <option value="AC">Central Air Conditioning</option>
              <option value="Wi-Fi">Campus Wi-Fi 6</option>
              <option value="GPU">GPU Computing Workstations</option>
            </select>
          </div>

          {/* Date & Time Slot Context */}
          <div style={{ paddingTop: "14px", borderTop: "1px solid var(--border-subtle)" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "var(--text-dim)", marginBottom: "8px" }}>
              Target Reservation Slot
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                style={{
                  padding: "6px 10px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-surface-elevated)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-main)",
                  fontSize: "12px",
                }}
              />
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  type="time"
                  value={filterStart}
                  onChange={(e) => setFilterStart(e.target.value)}
                  style={{
                    flex: 1,
                    padding: "6px 8px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--bg-surface-elevated)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-main)",
                    fontSize: "12px",
                  }}
                />
                <input
                  type="time"
                  value={filterEnd}
                  onChange={(e) => setFilterEnd(e.target.value)}
                  style={{
                    flex: 1,
                    padding: "6px 8px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--bg-surface-elevated)",
                    border: "1px solid var(--border-subtle)",
                    color: "var(--text-main)",
                    fontSize: "12px",
                  }}
                />
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT: Resource Cards Grid & Search */}
        <div>
          {/* Top Search Bar */}
          <div style={{ marginBottom: "20px" }}>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                placeholder="Search spaces, halls, computational labs, facilities across campus..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  padding: "14px 18px 14px 44px",
                  borderRadius: "var(--radius-lg)",
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-main)",
                  fontSize: "14px",
                  outline: "none",
                  boxShadow: "var(--shadow-sm)",
                }}
              />
              <span
                style={{
                  position: "absolute",
                  left: "16px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: "16px",
                  color: "var(--text-dim)",
                }}
              >
                🔍
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "8px", padding: "0 4px" }}>
              <span style={{ fontSize: "12px", color: "var(--text-dim)" }}>
                Showing <strong>{filteredSpaces.length}</strong> verified SRM campus resources
              </span>
              <span style={{ fontSize: "12px", color: "var(--text-dim)" }}>
                Target Slot: <strong>{filterDate}</strong> ({filterStart} - {filterEnd})
              </span>
            </div>
          </div>

          {/* Spaces Grid */}
          {loading ? (
            <LoadingSkeleton rows={4} height="120px" />
          ) : filteredSpaces.length === 0 ? (
            <EmptyState
              icon="🏛️"
              title="No Campus Spaces Matched"
              message="Try broadening your capacity, building, or facility filters to discover available spaces."
              action={
                <button
                  onClick={() => {
                    setFilterBuilding("");
                    setFilterType("");
                    setMinCapacity("");
                    setSelectedFacility("");
                    setSearchQuery("");
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "var(--radius-md)",
                    background: "var(--primary-600)",
                    color: "#fff",
                    fontWeight: 600,
                    fontSize: "13px",
                  }}
                >
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
              {filteredSpaces.map((space) => {
                const facilities = parseFacilities(space.facilities);

                return (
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
                      transition: "transform var(--transition-fast), border-color var(--transition-fast)",
                    }}
                  >
                    <div>
                      {/* Top Row: Building & Badges */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                        <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--primary-400)", textTransform: "uppercase" }}>
                          {space.building?.name || space.buildingName || "SRM Campus"}
                        </span>
                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <StatusBadge status={space.status || "AVAILABLE"} />
                        </div>
                      </div>

                      {/* Space Name & Code */}
                      <h3 style={{ margin: "0 0 6px", fontSize: "17px", fontWeight: 800, color: "var(--text-main)" }}>
                        {space.name}
                      </h3>
                      <div style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "12px" }}>
                        {space.code} • Floor {space.floor?.number ?? "G"} • {space.type}
                      </div>

                      {/* Capacity & Lab indicator */}
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 8px",
                            borderRadius: "var(--radius-md)",
                            background: "var(--bg-surface-elevated)",
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "var(--text-main)",
                          }}
                        >
                          <span>👥</span>
                          <span>{space.capacity} Capacity</span>
                        </div>
                        {space.isLab && (
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "4px 8px",
                              borderRadius: "var(--radius-md)",
                              background: "rgba(6, 182, 212, 0.12)",
                              border: "1px solid rgba(6, 182, 212, 0.3)",
                              fontSize: "11px",
                              fontWeight: 700,
                              color: "#06b6d4",
                            }}
                          >
                            <span>🔬</span>
                            <span>Laboratory Space</span>
                          </div>
                        )}
                      </div>

                      {/* Facilities Badges */}
                      {facilities.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "16px" }}>
                          {facilities.slice(0, 3).map((f, i) => (
                            <span
                              key={i}
                              style={{
                                fontSize: "11px",
                                background: "var(--bg-surface-elevated)",
                                color: "var(--text-dim)",
                                padding: "2px 6px",
                                borderRadius: "4px",
                              }}
                            >
                              {f}
                            </span>
                          ))}
                          {facilities.length > 3 && (
                            <span style={{ fontSize: "10px", color: "var(--text-dim)", alignSelf: "center" }}>
                              +{facilities.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Footer & Actions */}
                    <div>
                      <div style={{ marginBottom: "12px" }}>
                        <ProvenanceBadge status={space.provenanceStatus || "VERIFIED_OFFICIAL"} source="SRMIST" />
                      </div>

                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          onClick={() => setSelectedSpaceDetail(space)}
                          style={{
                            flex: 1,
                            padding: "8px 12px",
                            borderRadius: "var(--radius-md)",
                            background: "var(--bg-surface-elevated)",
                            border: "1px solid var(--border-subtle)",
                            color: "var(--text-main)",
                            fontSize: "12px",
                            fontWeight: 600,
                          }}
                        >
                          View Details
                        </button>
                        <button
                          onClick={() => startBooking(space)}
                          style={{
                            flex: 1,
                            padding: "8px 12px",
                            borderRadius: "var(--radius-md)",
                            background: "var(--primary-600)",
                            color: "#fff",
                            fontSize: "12px",
                            fontWeight: 700,
                          }}
                        >
                          Request Space
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* SPACE DETAIL MODAL / DRAWER */}
      <Modal
        isOpen={Boolean(selectedSpaceDetail)}
        onClose={() => setSelectedSpaceDetail(null)}
        title={selectedSpaceDetail ? selectedSpaceDetail.name : "Space Details"}
        maxWidth="680px"
      >
        {selectedSpaceDetail && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
              <div>
                <div style={{ fontSize: "14px", color: "var(--text-muted)", marginBottom: "4px" }}>
                  {selectedSpaceDetail.building?.name || selectedSpaceDetail.buildingName} • Floor {selectedSpaceDetail.floor?.number ?? "G"} • Room Code: {selectedSpaceDetail.code}
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <StatusBadge status={selectedSpaceDetail.status || "AVAILABLE"} />
                  <ProvenanceBadge status={selectedSpaceDetail.provenanceStatus || "VERIFIED_OFFICIAL"} source="SRMIST Public Registry" />
                </div>
              </div>
              <div style={{ fontSize: "20px", fontWeight: 800, color: "var(--primary-600)" }}>
                {selectedSpaceDetail.capacity} Seats
              </div>
            </div>

            <div style={{ marginBottom: "20px", padding: "14px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)" }}>
              <h4 style={{ margin: "0 0 8px", fontSize: "13px", textTransform: "uppercase", color: "var(--text-dim)" }}>
                Space Specifications
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", fontSize: "13px" }}>
                <div><strong>Space Type:</strong> {selectedSpaceDetail.type}</div>
                <div><strong>Lab Environment:</strong> {selectedSpaceDetail.isLab ? "Yes (Technical Lab)" : "Standard Venue"}</div>
                <div><strong>Standard Hours:</strong> 08:00 - 18:00 (Mon - Sat)</div>
                <div><strong>Air Conditioning:</strong> Climate-Controlled</div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "24px", borderTop: "1px solid var(--border-subtle)", paddingTop: "16px" }}>
              <button
                onClick={() => setSelectedSpaceDetail(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-surface-elevated)",
                  color: "var(--text-muted)",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                Close
              </button>
              <button
                onClick={() => {
                  const s = selectedSpaceDetail;
                  setSelectedSpaceDetail(null);
                  startBooking(s);
                }}
                style={{
                  padding: "8px 20px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--primary-600)",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                Proceed to Request →
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 7-STEP GUIDED BOOKING WIZARD */}
      <Modal
        isOpen={bookingWizardOpen}
        onClose={() => setBookingWizardOpen(false)}
        title={`Request Resource: ${targetSpace ? targetSpace.name : "Campus Space"}`}
        maxWidth="720px"
      >
        <div>
          {/* Step Progress Bar */}
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "24px", position: "relative" }}>
            {[
              "1. Space",
              "2. Schedule",
              "3. Details",
              "4. Attendees",
              "5. Equipment",
              "6. Conflicts",
              "7. Submit",
            ].map((stepLabel, idx) => {
              const stepNumber = idx + 1;
              const isPast = wizardStep > stepNumber;
              const isCurrent = wizardStep === stepNumber;
              return (
                <div key={idx} style={{ textAlign: "center", flex: 1, zIndex: 2 }}>
                  <div
                    style={{
                      width: "28px",
                      height: "28px",
                      borderRadius: "50%",
                      margin: "0 auto 6px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "12px",
                      fontWeight: 700,
                      background: isCurrent
                        ? "var(--primary-600)"
                        : isPast
                        ? "#10b981"
                        : "var(--bg-surface-elevated)",
                      color: isCurrent || isPast ? "#fff" : "var(--text-dim)",
                      border: `1px solid ${isCurrent || isPast ? "transparent" : "var(--border-subtle)"}`,
                    }}
                  >
                    {isPast ? "✓" : stepNumber}
                  </div>
                  <div style={{ fontSize: "10px", color: isCurrent ? "var(--text-main)" : "var(--text-dim)", fontWeight: isCurrent ? 700 : 500 }}>
                    {stepLabel}
                  </div>
                </div>
              );
            })}
          </div>

          {/* STEP 1: Resource Verification */}
          {wizardStep === 1 && (
            <div>
              <h4 style={{ margin: "0 0 10px", fontSize: "15px", color: "var(--text-main)" }}>Step 1: Confirm Target Resource</h4>
              <div style={{ padding: "16px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)", marginBottom: "16px" }}>
                <div style={{ fontSize: "18px", fontWeight: 800, color: "var(--text-main)" }}>{targetSpace?.name}</div>
                <div style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
                  {targetSpace?.building?.name || targetSpace?.buildingName} • Capacity: {targetSpace?.capacity} seats • Type: {targetSpace?.type}
                </div>
                <div style={{ marginTop: "10px" }}>
                  <ProvenanceBadge status={targetSpace?.provenanceStatus || "VERIFIED_OFFICIAL"} source="SRMIST" />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Date + Time */}
          {wizardStep === 2 && (
            <div>
              <h4 style={{ margin: "0 0 10px", fontSize: "15px", color: "var(--text-main)" }}>Step 2: Reservation Date & Operational Slot</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
                    Event Date
                  </label>
                  <input
                    type="date"
                    value={bookingData.eventDate}
                    onChange={(e) => setBookingData({ ...bookingData, eventDate: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: "var(--radius-md)",
                      background: "var(--bg-surface-elevated)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-main)",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={bookingData.startTime}
                      onChange={(e) => setBookingData({ ...bookingData, startTime: e.target.value })}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "var(--radius-md)",
                        background: "var(--bg-surface-elevated)",
                        border: "1px solid var(--border-subtle)",
                        color: "var(--text-main)",
                        fontSize: "14px",
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
                      End Time
                    </label>
                    <input
                      type="time"
                      value={bookingData.endTime}
                      onChange={(e) => setBookingData({ ...bookingData, endTime: e.target.value })}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "var(--radius-md)",
                        background: "var(--bg-surface-elevated)",
                        border: "1px solid var(--border-subtle)",
                        color: "var(--text-main)",
                        fontSize: "14px",
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Event Details */}
          {wizardStep === 3 && (
            <div>
              <h4 style={{ margin: "0 0 10px", fontSize: "15px", color: "var(--text-main)" }}>Step 3: Purpose & Event Details</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
                    Event Title / Session Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. AI / ML Technical Workshop"
                    value={bookingData.title}
                    onChange={(e) => setBookingData({ ...bookingData, title: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: "var(--radius-md)",
                      background: "var(--bg-surface-elevated)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-main)",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
                    Description & Department Justification
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide details on expected equipment and faculty supervisor..."
                    value={bookingData.description}
                    onChange={(e) => setBookingData({ ...bookingData, description: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: "var(--radius-md)",
                      background: "var(--bg-surface-elevated)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-main)",
                      fontSize: "14px",
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Expected Attendees */}
          {wizardStep === 4 && (
            <div>
              <h4 style={{ margin: "0 0 10px", fontSize: "15px", color: "var(--text-main)" }}>Step 4: Expected Attendees & Capacity Fit</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "var(--text-dim)", marginBottom: "6px" }}>
                    Estimated Participant Count
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={targetSpace?.capacity || 4000}
                    value={bookingData.expectedAttendees}
                    onChange={(e) => setBookingData({ ...bookingData, expectedAttendees: parseInt(e.target.value, 10) || 1 })}
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      borderRadius: "var(--radius-md)",
                      background: "var(--bg-surface-elevated)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-main)",
                      fontSize: "14px",
                    }}
                  />
                </div>
                <div style={{ padding: "14px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)" }}>
                  <div style={{ fontSize: "13px", fontWeight: 700 }}>Venue Capacity: {targetSpace?.capacity} Seats</div>
                  <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    Calculated Fill Ratio: {Math.round((bookingData.expectedAttendees / (targetSpace?.capacity || 1)) * 100)}%
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Required Equipment */}
          {wizardStep === 5 && (
            <div>
              <h4 style={{ margin: "0 0 10px", fontSize: "15px", color: "var(--text-main)" }}>Step 5: Equipment & Asset Allocation</h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                {[
                  { name: "Laser Projector & HDMI Kit", id: "eq_proj" },
                  { name: "Wireless Handheld Microphones (2x)", id: "eq_mic" },
                  { name: "PA Speaker System", id: "eq_pa" },
                  { name: "Telepresence Video Conf Unit", id: "eq_vc" },
                ].map((eq) => {
                  const selected = bookingData.requiredEquipment.includes(eq.name);
                  return (
                    <div
                      key={eq.id}
                      onClick={() => {
                        const next = selected
                          ? bookingData.requiredEquipment.filter((x) => x !== eq.name)
                          : [...bookingData.requiredEquipment, eq.name];
                        setBookingData({ ...bookingData, requiredEquipment: next });
                      }}
                      style={{
                        padding: "12px",
                        borderRadius: "var(--radius-md)",
                        background: selected ? "rgba(37, 127, 249, 0.15)" : "var(--bg-surface-elevated)",
                        border: `1px solid ${selected ? "var(--primary-600)" : "var(--border-subtle)"}`,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        fontSize: "13px",
                      }}
                    >
                      <span>{selected ? "☑" : "☐"}</span>
                      <span>{eq.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 6: Review Conflicts & Real Availability */}
          {wizardStep === 6 && (
            <div>
              <h4 style={{ margin: "0 0 10px", fontSize: "15px", color: "var(--text-main)" }}>
                Step 6: Live Availability & Conflict Validation
              </h4>

              {checkingAvailability ? (
                <div style={{ textAlign: "center", padding: "30px 0" }}>
                  <LoadingSkeleton rows={2} height="50px" />
                  <p style={{ fontSize: "13px", color: "var(--text-dim)", marginTop: "12px" }}>
                    Querying SRM Kattankulathur Resource Engine...
                  </p>
                </div>
              ) : availabilityResult ? (
                <div>
                  {availabilityResult.available ? (
                    <div
                      style={{
                        padding: "16px",
                        borderRadius: "var(--radius-md)",
                        background: "rgba(16, 185, 129, 0.15)",
                        border: "1px solid rgba(16, 185, 129, 0.3)",
                        marginBottom: "16px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 700, color: "#10b981", fontSize: "15px" }}>
                        <span>✓</span>
                        <span>Resource is Available!</span>
                      </div>
                      <p style={{ margin: "6px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                        No overlapping bookings or scheduled timetable sessions exist for {targetSpace?.name} on {bookingData.eventDate} ({bookingData.startTime} - {bookingData.endTime}).
                      </p>
                    </div>
                  ) : (
                    <div>
                      <ConflictAlert conflict={availabilityResult} />

                      {availabilityResult.actionableAdvice && (
                        <div style={{ padding: "10px 14px", background: "rgba(245, 158, 11, 0.12)", border: "1px solid rgba(245, 158, 11, 0.3)", borderRadius: "var(--radius-md)", color: "#f59e0b", fontSize: "13px", marginBottom: "16px", fontWeight: 600 }}>
                          💡 Optimization Advice: {availabilityResult.actionableAdvice}
                        </div>
                      )}

                      {/* Smart Alternatives */}
                      {(availabilityResult.smartAlternatives || availabilityResult.alternatives || []).length > 0 && (
                        <div>
                          <h5 style={{ margin: "0 0 10px", fontSize: "14px", color: "var(--text-main)" }}>
                            ✨ Smart Ranked Substitute Spaces
                          </h5>
                          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {(availabilityResult.smartAlternatives || availabilityResult.alternatives).map((altItem) => {
                              const s = altItem.resource || altItem;
                              return (
                                <AlternativeResourceCard
                                  key={s.id}
                                  space={{
                                    ...s,
                                    recommendationReason: altItem.reasons ? altItem.reasons[0] : `${altItem.score || 90}% optimization match`,
                                  }}
                                  onSelect={(newSpace) => {
                                    setTargetSpace(newSpace);
                                    runAvailabilityCheck(newSpace);
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* STEP 7: Submit Request */}
          {wizardStep === 7 && (
            <div>
              <h4 style={{ margin: "0 0 10px", fontSize: "15px", color: "var(--text-main)" }}>Step 7: Review & Final Dispatch</h4>
              <div style={{ padding: "16px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-md)", marginBottom: "16px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                  <div><strong>Resource:</strong> {targetSpace?.name}</div>
                  <div><strong>Location:</strong> {targetSpace?.building?.name || targetSpace?.buildingName}</div>
                  <div><strong>Date:</strong> {bookingData.eventDate}</div>
                  <div><strong>Slot:</strong> {bookingData.startTime} - {bookingData.endTime}</div>
                  <div><strong>Attendees:</strong> {bookingData.expectedAttendees} participants</div>
                  <div><strong>Event:</strong> {bookingData.title || "Untitled Session"}</div>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "24px",
              paddingTop: "16px",
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            {wizardStep > 1 ? (
              <button
                onClick={() => setWizardStep(wizardStep - 1)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-surface-elevated)",
                  color: "var(--text-main)",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                ← Previous Step
              </button>
            ) : (
              <div />
            )}

            {wizardStep < 7 ? (
              <button
                onClick={() => {
                  if (wizardStep === 5) runAvailabilityCheck();
                  if (wizardStep === 3 && !bookingData.title.trim()) {
                    alert("Please provide an event title before continuing.");
                    return;
                  }
                  setWizardStep(wizardStep + 1);
                }}
                style={{
                  padding: "8px 20px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--primary-600)",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                Continue →
              </button>
            ) : (
              <button
                onClick={submitBookingRequest}
                disabled={submittingBooking}
                style={{
                  padding: "10px 24px",
                  borderRadius: "var(--radius-md)",
                  background: "#10b981",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 800,
                  cursor: submittingBooking ? "not-allowed" : "pointer",
                }}
              >
                {submittingBooking ? "Submitting..." : "🚀 Submit Booking Request"}
              </button>
            )}
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
