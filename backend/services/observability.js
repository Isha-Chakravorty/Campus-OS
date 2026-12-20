/**
 * Structured Observability Logger for SRM Campus OS
 * Logs critical operational events with sanitized metadata.
 * STRICT SECURITY RULE: Never logs passwords, JWT tokens, API keys, or raw secrets.
 */

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "secret",
  "jwt",
  "authorization",
  "apiKey",
  "key",
  "ai_provider_key",
]);

function sanitizeMetadata(data) {
  if (!data || typeof data !== "object") return data;
  if (Array.isArray(data)) return data.map(sanitizeMetadata);

  const clean = {};
  for (const [k, v] of Object.entries(data)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      clean[k] = "[REDACTED]";
    } else if (v && typeof v === "object") {
      clean[k] = sanitizeMetadata(v);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

const memoryLogs = [];
const MAX_LOGS = 500;

function logEvent(eventType, details = {}) {
  const timestamp = new Date().toISOString();
  const sanitized = sanitizeMetadata(details);

  const entry = {
    timestamp,
    event: eventType,
    ...sanitized,
  };

  memoryLogs.push(entry);
  if (memoryLogs.length > MAX_LOGS) {
    memoryLogs.shift();
  }

  // Console output in structured format
  if (process.env.NODE_ENV !== "test") {
    console.log(`[SRM_EVENT] [${timestamp}] [${eventType}]`, JSON.stringify(sanitized));
  }

  return entry;
}

function getRecentLogs(limit = 50, filterEvent = null) {
  let logs = [...memoryLogs];
  if (filterEvent) {
    logs = logs.filter((l) => l.event === filterEvent);
  }
  return logs.slice(-limit).reverse();
}

module.exports = {
  logEvent,
  getRecentLogs,
  sanitizeMetadata,
};
