const jwt = require("jsonwebtoken");
const { logEvent } = require("../services/observability");

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    logEvent("AUTH_FAILURE", { reason: "NO_HEADER", path: req.originalUrl || req.url });
    return res.status(401).json({
      message: "No token provided",
      error: { code: "UNAUTHORIZED", message: "No token provided" },
    });
  }

  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer" || !parts[1]) {
    logEvent("AUTH_FAILURE", { reason: "MALFORMED_HEADER", path: req.originalUrl || req.url });
    return res.status(401).json({
      message: "Malformed authorization header. Expected 'Bearer <token>'",
      error: { code: "MALFORMED_TOKEN", message: "Malformed authorization header. Expected 'Bearer <token>'" },
    });
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallback_srm_secret_key");
    req.user = decoded;
    next();
  } catch (error) {
    const code = error.name === "TokenExpiredError" ? "TOKEN_EXPIRED" : "INVALID_TOKEN";
    logEvent("AUTH_FAILURE", { reason: code, path: req.originalUrl || req.url });
    return res.status(401).json({
      message: "Invalid token",
      error: { code, message: "Invalid or expired token" },
    });
  }
};

const authorizeAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "ADMIN") {
    logEvent("AUTH_FAILURE", {
      reason: "ADMIN_FORBIDDEN",
      userId: req.user?.id,
      role: req.user?.role,
      path: req.originalUrl || req.url,
    });
    return res.status(403).json({
      message: "Admin access only",
      error: { code: "FORBIDDEN", message: "Admin access only" },
    });
  }
  next();
};

module.exports = { authenticate, authorizeAdmin };
