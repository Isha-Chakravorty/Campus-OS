require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { errorHandler } = require("./middlewares/errorHandler.middleware");
const { createRateLimiter } = require("./middlewares/rateLimiter.middleware");

const app = express();
const PORT = process.env.PORT || 5000;

// Global middleware
// CORS — in production set CORS_ORIGIN to the frontend URL (e.g. https://your-app.vercel.app)
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : ["http://localhost:5173", "http://localhost:3000"];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin ${origin} not allowed`));
      }
    },
    credentials: true,
  })
);

// Payload size limit to prevent memory abuse
app.use(express.json({ limit: "1mb" }));

// Rate limiting for AI and compute-intensive endpoints
const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: "AI Copilot request rate limit reached. Please wait before querying again.",
});

// ================= ROUTE IMPORTS =================
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const adminRoutes = require("./routes/admin.routes");

const departmentRoutes = require("./routes/department.routes");
const courseRoutes = require("./routes/course.routes");
const facultyRoutes = require("./routes/faculty.routes");
const batchRoutes = require("./routes/batch.routes");
const roomRoutes = require("./routes/room.routes");

const timetableRoutes = require("./routes/timetable.routes");
const timetableViewRoutes = require("./routes/timetable.view.routes");
const generateRoutes = require("./routes/generate.routes");

// SRM Campus OS Core Workflows Mounting
const spaceRoutes = require("./routes/space.routes");
const bookingRoutes = require("./routes/booking.routes");
const approvalRoutes = require("./routes/approval.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const intelligenceRoutes = require("./routes/intelligence.routes");
const demoRoutes = require("./routes/demo.routes");

// ================= ROUTE MOUNTING =================
app.use("/api", healthRoutes);
app.use("/api", authRoutes);
app.use("/api", userRoutes);

app.use("/api/admin", adminRoutes);

app.use("/api", departmentRoutes);
app.use("/api", courseRoutes);
app.use("/api", facultyRoutes);
app.use("/api", batchRoutes);
app.use("/api", roomRoutes);

app.use("/api/timetable", timetableRoutes);
app.use("/api", timetableViewRoutes);
app.use("/api", generateRoutes);

// SRM Campus OS Core Workflows Mounting
app.use("/api", spaceRoutes);
app.use("/api", bookingRoutes);
app.use("/api", approvalRoutes);
app.use("/api", analyticsRoutes);

// Apply rate limiting specifically on Copilot query endpoint
app.use("/api/intelligence/query", aiLimiter);
app.use("/api", intelligenceRoutes);

// Demo Mode & System Status Routes
app.use("/api", demoRoutes);

// Global Error Handler Middleware
app.use(errorHandler);

// ================= SERVER START =================
if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
