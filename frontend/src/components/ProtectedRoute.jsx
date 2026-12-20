import React from "react";
import { Navigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";

const ProtectedRoute = ({ children, allowedRoles }) => {
  const token = localStorage.getItem("token");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  let decoded = null;
  try {
    decoded = jwtDecode(token);
    // Check if token has expired
    if (decoded.exp && decoded.exp * 1000 < Date.now()) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      return <Navigate to="/login" replace />;
    }
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    return <Navigate to="/login" replace />;
  }

  const effectiveRole = localStorage.getItem("role") || decoded?.role;

  if (!allowedRoles.includes(effectiveRole)) {
    // 403 Forbidden: Authenticated user does not have permission for this section.
    // Do NOT redirect to login.
    const dashboardUrl =
      effectiveRole === "ADMIN" ? "/admin/dashboard" :
      effectiveRole === "FACULTY" ? "/faculty/dashboard" :
      "/student/dashboard";

    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#f8fafc",
        padding: "20px",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      }}>
        <div style={{
          maxWidth: "460px",
          width: "100%",
          background: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          padding: "36px 32px",
          textAlign: "center",
          boxShadow: "0 1px 4px rgba(0,0,0,0.05)"
        }}>
          <div style={{ fontSize: "36px", marginBottom: "12px" }}>🚫</div>
          <h2 style={{ margin: "0 0 8px 0", color: "#0f172a", fontSize: "20px" }}>Access Restricted (403)</h2>
          <p style={{ color: "#64748b", fontSize: "14px", lineHeight: "1.5", marginBottom: "24px" }}>
            Your account ({effectiveRole}) does not have permission to access this section.
          </p>
          <button
            onClick={() => window.location.href = dashboardUrl}
            style={{
              padding: "9px 20px",
              background: "#3b82f6",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              fontWeight: 600,
              fontSize: "14px",
              cursor: "pointer"
            }}
          >
            Return to My Dashboard
          </button>
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;