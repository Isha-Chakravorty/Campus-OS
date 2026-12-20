import { Routes, Route, Navigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import Login from "./pages/login";
import AdminDashboard from "./pages/admin/Dashboard";
import StudentDashboard from "./pages/student/StudentDashboard";
import FacultyDashboard from "./pages/faculty/FacultyDashboard";
import StudentTimetable from "./pages/student/timetable";
import FacultyTimetable from "./pages/faculty/timetable";
import TimetablePage from "./components/admin/TimetablePage.jsx";
import ProtectedRoute from "./components/ProtectedRoute";
import SpacesExplorer from "./pages/SpacesExplorer";
import AdminApprovals from "./pages/AdminApprovals";
import MyBookings from "./pages/MyBookings";
import ConflictCenter from "./pages/admin/ConflictCenter";
import AnalyticsDashboard from "./pages/admin/AnalyticsDashboard";
import AuditTrail from "./pages/admin/AuditTrail";
import AICopilot from "./pages/AICopilot";
import SimulationLab from "./pages/SimulationLab";
import CampusExplorer from "./pages/CampusExplorer";

// Dynamic Role Redirection Component for common routes
function RoleRedirect() {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;

  try {
    const decoded = jwtDecode(token);
    if (decoded.exp && decoded.exp * 1000 < Date.now()) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      return <Navigate to="/login" replace />;
    }
    const role = localStorage.getItem("role") || decoded?.role;
    if (role === "ADMIN") return <Navigate to="/admin/dashboard" replace />;
    if (role === "FACULTY") return <Navigate to="/faculty/dashboard" replace />;
    return <Navigate to="/student/dashboard" replace />;
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    return <Navigate to="/login" replace />;
  }
}

function TimetableRedirect() {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;

  try {
    const decoded = jwtDecode(token);
    if (decoded.exp && decoded.exp * 1000 < Date.now()) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      return <Navigate to="/login" replace />;
    }
    const role = localStorage.getItem("role") || decoded?.role;
    if (role === "ADMIN") return <Navigate to="/admin/timetable" replace />;
    if (role === "FACULTY") return <Navigate to="/faculty/timetable" replace />;
    return <Navigate to="/student/timetable" replace />;
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    return <Navigate to="/login" replace />;
  }
}

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<Login />} />

      {/* Role Adaptive Aliases */}
      <Route path="/dashboard" element={<RoleRedirect />} />
      <Route path="/timetable" element={<TimetableRedirect />} />
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="/admin/resources" element={<Navigate to="/spaces" replace />} />
      <Route path="/bookings/request" element={<Navigate to="/spaces" replace />} />
      <Route path="/availability" element={<Navigate to="/spaces" replace />} />

      {/* Shared Resource Explorer, Topology & My Bookings (Authenticated) */}
      <Route
        path="/spaces"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "FACULTY", "STUDENT"]}>
            <SpacesExplorer />
          </ProtectedRoute>
        }
      />
      <Route
        path="/spaces/:id"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "FACULTY", "STUDENT"]}>
            <SpacesExplorer />
          </ProtectedRoute>
        }
      />
      <Route
        path="/campus-explorer"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "FACULTY", "STUDENT"]}>
            <CampusExplorer />
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-bookings"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "FACULTY", "STUDENT"]}>
            <MyBookings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "FACULTY", "STUDENT"]}>
            <MyBookings />
          </ProtectedRoute>
        }
      />

      {/* AI Campus Copilot (Authenticated) */}
      <Route
        path="/ai"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "FACULTY", "STUDENT"]}>
            <AICopilot />
          </ProtectedRoute>
        }
      />
      <Route
        path="/copilot"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "FACULTY", "STUDENT"]}>
            <AICopilot />
          </ProtectedRoute>
        }
      />

      {/* Campus Simulation Lab (Admin Only) */}
      <Route
        path="/simulation"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <SimulationLab />
          </ProtectedRoute>
        }
      />

      {/* Admin Operations & Governance */}
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/timetable"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <TimetablePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/approvals"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <AdminApprovals />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/conflicts"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <ConflictCenter />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <AnalyticsDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit"
        element={
          <ProtectedRoute allowedRoles={["ADMIN"]}>
            <AuditTrail />
          </ProtectedRoute>
        }
      />

      {/* Student Protected Routes */}
      <Route
        path="/student/dashboard"
        element={
          <ProtectedRoute allowedRoles={["STUDENT"]}>
            <StudentDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/timetable"
        element={
          <ProtectedRoute allowedRoles={["STUDENT"]}>
            <StudentTimetable />
          </ProtectedRoute>
        }
      />

      {/* Faculty Protected Routes */}
      <Route
        path="/faculty/dashboard"
        element={
          <ProtectedRoute allowedRoles={["FACULTY"]}>
            <FacultyDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/faculty/timetable"
        element={
          <ProtectedRoute allowedRoles={["FACULTY"]}>
            <FacultyTimetable />
          </ProtectedRoute>
        }
      />

      {/* Fallback Routes */}
      <Route path="/" element={<RoleRedirect />} />
      <Route path="*" element={<RoleRedirect />} />
    </Routes>
  );
}

export default App;
