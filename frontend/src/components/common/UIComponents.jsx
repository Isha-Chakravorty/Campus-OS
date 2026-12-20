import React from "react";

export function ProvenanceBadge({ status = "VERIFIED_OFFICIAL", source = null }) {
  const config = {
    VERIFIED_OFFICIAL: {
      bg: "#d1fae5",
      border: "#a7f3d0",
      color: "#065f46",
      label: "VERIFIED SRM DATA",
    },
    DEMO_DATA: {
      bg: "#fef3c7",
      border: "#fde68a",
      color: "#92400e",
      label: "DEMO / SIMULATION",
    },
    UNKNOWN: {
      bg: "#f1f5f9",
      border: "#e2e8f0",
      color: "#64748b",
      label: "DATA NOT AVAILABLE",
    },
  };

  const c = config[status] || config.UNKNOWN;

  return (
    <span
      title={source ? `Source: ${source}` : `Data provenance: ${c.label}`}
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: "999px",
        fontSize: "11px",
        fontWeight: 700,
        background: c.bg,
        border: `1px solid ${c.border}`,
        color: c.color,
      }}
    >
      ✓ {c.label}
    </span>
  );
}

export function StatusBadge({ status = "AVAILABLE" }) {
  const config = {
    AVAILABLE: {
      bg: "#d1fae5",
      color: "#065f46",
      label: "Available",
    },
    PARTIALLY_AVAILABLE: {
      bg: "#fef3c7",
      color: "#92400e",
      label: "Partially Available",
    },
    BOOKED: {
      bg: "#fee2e2",
      color: "#991b1b",
      label: "Booked",
    },
    MAINTENANCE: {
      bg: "#ede9fe",
      color: "#5b21b6",
      label: "Maintenance",
    },
    CONFIRMED: {
      bg: "#d1fae5",
      color: "#065f46",
      label: "Confirmed",
    },
    PENDING: {
      bg: "#fef3c7",
      color: "#92400e",
      label: "Pending",
    },
    REJECTED: {
      bg: "#fee2e2",
      color: "#991b1b",
      label: "Rejected",
    },
  };

  const c = config[status] || { bg: "#f1f5f9", color: "#64748b", label: status };

  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: "4px",
        fontSize: "12px",
        fontWeight: 600,
        background: c.bg,
        color: c.color,
      }}
    >
      {c.label}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        padding: "20px",
        boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: "#64748b" }}>{title}</span>
        {icon && <span style={{ fontSize: "20px" }}>{icon}</span>}
      </div>
      <div style={{ fontSize: "26px", fontWeight: 700, color: "#0f172a" }}>
        {value}
      </div>
      {subtitle && (
        <div style={{ fontSize: "12px", color: "#94a3b8" }}>
          {subtitle}
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, badge = null, actions = null }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        flexWrap: "wrap",
        gap: "16px",
        marginBottom: "24px",
      }}
    >
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
          <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "#0f172a" }}>{title}</h1>
          {badge}
        </div>
        {subtitle && <p style={{ margin: 0, fontSize: "14px", color: "#64748b" }}>{subtitle}</p>}
      </div>
      {actions && <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon = "📦", title, message, action = null }) {
  return (
    <div
      style={{
        padding: "40px 20px",
        textAlign: "center",
        background: "#fff",
        border: "1px dashed #cbd5e1",
        borderRadius: "10px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ fontSize: "36px", marginBottom: "8px" }}>{icon}</div>
      <h3 style={{ margin: "0 0 6px", fontSize: "16px", fontWeight: 600, color: "#0f172a" }}>
        {title}
      </h3>
      <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748b", maxWidth: "400px" }}>
        {message}
      </p>
      {action}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{
            height: "36px",
            borderRadius: "6px",
            background: "#f1f5f9",
          }}
        />
      ))}
    </div>
  );
}

export function ConflictAlert({ conflict }) {
  if (!conflict) return null;
  return (
    <div
      style={{
        padding: "16px",
        borderRadius: "8px",
        background: "#fef2f2",
        border: "1px solid #fecaca",
        color: "#991b1b",
        marginBottom: "16px",
        fontSize: "13px",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: "4px" }}>⚠️ Conflict Detected</div>
      <div>{conflict.reason || conflict.message || "This slot collides with an existing booking or timetable allocation."}</div>
    </div>
  );
}

export function AlternativeResourceCard({ space, onSelect }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "12px 16px",
        background: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: "8px",
        gap: "12px",
      }}
    >
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontWeight: 700, fontSize: "14px", color: "#0f172a" }}>{space.name}</span>
          <StatusBadge status={space.status || "AVAILABLE"} />
        </div>
        <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
          {space.building?.name || space.buildingName || "SRM Campus"} • Capacity: {space.capacity} seats • Type: {space.type}
        </div>
        {space.recommendationReason && (
          <div style={{ fontSize: "11px", color: "#0284c7", fontWeight: 600, marginTop: "4px" }}>
            💡 {space.recommendationReason}
          </div>
        )}
      </div>
      {onSelect && (
        <button
          onClick={() => onSelect(space)}
          style={{
            padding: "8px 14px",
            borderRadius: "6px",
            background: "#3b82f6",
            color: "#fff",
            fontSize: "12px",
            fontWeight: 600,
            border: "none",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          Select Space →
        </button>
      )}
    </div>
  );
}

export function Modal({ isOpen, onClose, title, children, maxWidth = "600px" }) {
  if (!isOpen) return null;
  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0, 0, 0, 0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          width: "100%",
          maxWidth,
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>
            {title}
          </h3>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "#64748b",
              fontSize: "18px",
              cursor: "pointer",
              padding: "4px 8px",
            }}
          >
            ✕
          </button>
        </div>
        <div style={{ padding: "20px", overflowY: "auto", flex: 1 }}>{children}</div>
      </div>
    </div>
  );
}

export function Tabs({ tabs, activeTab, onChange }) {
  return (
    <div style={{ display: "flex", gap: "6px", marginBottom: "16px", borderBottom: "2px solid #e2e8f0" }}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            style={{
              padding: "8px 16px",
              border: "none",
              background: "none",
              fontSize: "13px",
              fontWeight: isActive ? 700 : 400,
              color: isActive ? "#3b82f6" : "#64748b",
              cursor: "pointer",
              borderBottom: isActive ? "2px solid #3b82f6" : "2px solid transparent",
              marginBottom: "-2px",
            }}
          >
            {tab.label} {tab.count !== undefined && `(${tab.count})`}
          </button>
        );
      })}
    </div>
  );
}
