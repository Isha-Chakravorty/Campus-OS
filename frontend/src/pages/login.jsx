import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        if (!decoded.exp || decoded.exp * 1000 > Date.now()) {
          const role = localStorage.getItem("role") || decoded?.role;
          if (role === "ADMIN") navigate("/admin/dashboard", { replace: true });
          else if (role === "FACULTY") navigate("/faculty/dashboard", { replace: true });
          else navigate("/student/dashboard", { replace: true });
        }
      } catch {
        // invalid token; allow login form
      }
    }
  }, [navigate]);

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (res.status === 401) throw new Error("Invalid email or password");
      if (!res.ok) throw new Error(data.message || "Login failed");

      const decoded = jwtDecode(data.token);
      if (!decoded?.role) throw new Error("Invalid token received");

      localStorage.setItem("token", data.token);
      localStorage.setItem("role", decoded.role);

      if (decoded.role === "ADMIN") navigate("/admin/dashboard");
      else if (decoded.role === "FACULTY") navigate("/faculty/dashboard");
      else navigate("/student/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #e0f2fe 0%, #f0fdf4 100%)",
      padding: "20px",
    }}>
      <div style={{
        width: "100%",
        maxWidth: "400px",
        background: "#fff",
        borderRadius: "12px",
        boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        padding: "40px 36px",
      }}>
        {/* Logo / Title */}
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
          <div style={{ fontSize: "32px", marginBottom: "8px" }}>🎓</div>
          <h2 style={{ margin: 0, fontSize: "22px", color: "#0f172a" }}>Smart Campus</h2>
          <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: "14px" }}>
            Timetabling & Resource Allocation System
          </p>
        </div>

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: "16px" }}>
            <label style={labelStyle}>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@university.edu"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "20px" }}>
            <label style={labelStyle}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              style={inputStyle}
            />
          </div>

          {error && (
            <div style={{
              marginBottom: "16px",
              padding: "10px 14px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: "6px",
              color: "#dc2626",
              fontSize: "14px",
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "11px",
              background: loading ? "#93c5fd" : "#3b82f6",
              color: "#fff",
              border: "none",
              borderRadius: "8px",
              fontSize: "15px",
              fontWeight: 600,
              cursor: loading ? "not-allowed" : "pointer",
              transition: "background 0.15s",
            }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Demo Quick Access */}
        <div style={{ marginTop: "24px", paddingTop: "20px", borderTop: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", color: "#94a3b8", marginBottom: "8px", textAlign: "center" }}>
            Demo Quick Access
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
            <button
              type="button"
              onClick={() => quickFill("admin@campus.edu", "admin123")}
              style={quickBtnStyle("#dbeafe", "#1e40af")}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => quickFill("faculty@campus.edu", "faculty123")}
              style={quickBtnStyle("#d1fae5", "#065f46")}
            >
              Faculty
            </button>
            <button
              type="button"
              onClick={() => quickFill("student@campus.edu", "student123")}
              style={quickBtnStyle("#fef3c7", "#92400e")}
            >
              Student
            </button>
          </div>
        </div>

        <p style={{ textAlign: "center", marginTop: "24px", fontSize: "12px", color: "#94a3b8" }}>
          SRMIST Kattankulathur Campus Management
        </p>
      </div>
    </div>
  );
}

const labelStyle = {
  display: "block",
  marginBottom: "6px",
  fontSize: "13px",
  fontWeight: 600,
  color: "#374151",
};

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #d1d5db",
  borderRadius: "6px",
  fontSize: "14px",
  outline: "none",
  boxSizing: "border-box",
  transition: "border-color 0.15s",
};

const quickBtnStyle = (bg, color) => ({
  padding: "6px 8px",
  borderRadius: "6px",
  background: bg,
  border: "none",
  color: color,
  fontSize: "12px",
  fontWeight: 600,
  cursor: "pointer",
});

export default Login;
