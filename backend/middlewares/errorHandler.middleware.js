/**
 * Standardized Error Handling Middleware for SRM Campus OS
 * Returns consistent error envelopes across all endpoints:
 * {
 *   "error": {
 *     "code": "ERROR_CODE",
 *     "message": "Human readable message",
 *     "details": null
 *   }
 * }
 * STRICT SECURITY: Suppresses internal stack traces from leaking to client in production.
 */

const { logEvent } = require("../services/observability");

function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let code = err.code || "INTERNAL_SERVER_ERROR";
  let message = err.message || "An unexpected campus system error occurred.";
  let details = err.details || null;

  // JSON parse / syntax error
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    status = 400;
    code = "MALFORMED_JSON_PAYLOAD";
    message = "Request body contains invalid JSON syntax.";
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    status = 401;
    code = "INVALID_TOKEN";
    message = "Authentication token is invalid or corrupted.";
  } else if (err.name === "TokenExpiredError") {
    status = 401;
    code = "TOKEN_EXPIRED";
    message = "Authentication session has expired. Please log in again.";
  }

  // Record in observability logger
  logEvent("SERVER_ERROR", {
    path: req.originalUrl || req.url,
    method: req.method,
    statusCode: status,
    code,
    message,
    user: req.user ? { id: req.user.id, role: req.user.role } : null,
  });

  res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  });
}

/**
 * Helper to generate standard API error responses
 */
function createApiError(status, code, message, details = null) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  err.details = details;
  return err;
}

module.exports = {
  errorHandler,
  createApiError,
};
