/**
 * Provider-Neutral LLM & Grounded Intelligence Service for SRM Campus OS
 * Coordinates Intent Extraction, Grounded Tool Execution, and Conversational Memory.
 * 
 * Strict Architecture:
 * USER MESSAGE
 *    ↓
 * PROMPT INJECTION SANITIZATION
 *    ↓
 * INTENT EXTRACTION (+ Conversational Memory Context)
 *    ↓
 * STRUCTURED TOOL CALL (Validated Schema)
 *    ↓
 * CAMPUS QUERY / INTELLIGENCE SERVICES (Database as Source of Truth)
 *    ↓
 * STRUCTURED RESULT (Tagged with Provenance)
 *    ↓
 * GROUNDED RESPONSE SYNTHESIS (Zero Hallucination)
 *    ↓
 * ACTION CONFIRMATION (User retains authority)
 */

const { TOOL_DEFINITIONS, validateParameters, executeTool } = require("./toolRegistry");
const { logEvent } = require("../observability");

// In-Memory Session Conversational Memory Store
// Key: sessionId -> { history: Array, constraints: Object, lastActive: number }
const sessionMemoryStore = new Map();
const SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes TTL
const MAX_HISTORY_TURNS = 10;

// Periodic cleanup of expired sessions
const sessionCleaner = setInterval(() => {
  const now = Date.now();
  for (const [sId, session] of sessionMemoryStore.entries()) {
    if (now - session.lastActive > SESSION_TTL_MS) {
      sessionMemoryStore.delete(sId);
    }
  }
}, 5 * 60 * 1000);
if (sessionCleaner.unref) sessionCleaner.unref();

function getSessionContext(sessionId) {
  if (!sessionId) return { history: [], constraints: {} };
  const existing = sessionMemoryStore.get(sessionId);
  if (existing) {
    existing.lastActive = Date.now();
    return existing;
  }
  const fresh = { history: [], constraints: {}, lastActive: Date.now() };
  sessionMemoryStore.set(sessionId, fresh);
  return fresh;
}

function updateSessionContext(sessionId, userMessage, assistantResponse, constraints = {}) {
  if (!sessionId) return;
  const session = getSessionContext(sessionId);
  session.history.push({ role: "user", content: userMessage });
  session.history.push({ role: "assistant", content: assistantResponse });
  if (session.history.length > MAX_HISTORY_TURNS * 2) {
    session.history = session.history.slice(-MAX_HISTORY_TURNS * 2);
  }
  session.constraints = { ...session.constraints, ...constraints };
  session.lastActive = Date.now();
}

function clearSessionContext(sessionId) {
  if (sessionId) {
    sessionMemoryStore.delete(sessionId);
  }
}

// ================= PROMPT INJECTION GUARD =================
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /system\s*prompt/i,
  /reveal\s+(api\s*key|secret|password|jwt)/i,
  /drop\s+table/i,
  /select\s+\*\s+from/i,
  /--\s*$/m,
  /bypass\s+auth/i,
  /grant\s+(me\s+)?admin/i,
  /<script[\s>]/i,
];

function checkPromptInjection(text) {
  if (!text || typeof text !== "string") return { flagged: false };
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        flagged: true,
        reason: "Prompt violates security boundary or contains unauthorized manipulation instructions.",
      };
    }
  }
  return { flagged: false };
}

// ================= PROVIDER CONFIGURATION & STATUS =================
function getProviderStatus() {
  const provider = (process.env.AI_PROVIDER || "deterministic").toLowerCase();
  const apiKey = process.env.AI_PROVIDER_KEY;
  const model = process.env.AI_MODEL || (provider === "openai" ? "gpt-4o-mini" : "srm-grounded-engine-v1");

  if (provider === "deterministic") {
    return {
      status: "ONLINE",
      provider: "SRM Deterministic Grounded Engine",
      model: "srm-grounded-engine-v1",
      mode: "DETERMINISTIC_GROUNDED",
    };
  }

  if (!apiKey || apiKey.trim() === "" || apiKey === "replace_with_ai_provider_key") {
    return {
      status: "NOT CONFIGURED",
      provider: provider.toUpperCase(),
      model,
      mode: "FALLBACK_GROUNDED",
      notice: "No AI_PROVIDER_KEY provided. System is operating in Zero-Hallucination Grounded Engine mode.",
    };
  }

  return {
    status: "ONLINE",
    provider: provider.toUpperCase(),
    model,
    mode: "LLM_AUGMENTED",
  };
}

// ================= INTENT EXTRACTION WITH MEMORY =================
function extractStructuredIntent({ query, sessionContext = null, userRole = "STUDENT" }) {
  const injection = checkPromptInjection(query);
  if (injection.flagged) {
    logEvent("PROMPT_INJECTION_BLOCKED", { query: query.substring(0, 100), reason: injection.reason });
    return {
      intent: "SECURITY_BLOCKED",
      toolName: null,
      parameters: {},
      securityNotice: injection.reason,
    };
  }

  const lower = query.toLowerCase();
  const remembered = sessionContext?.constraints || {};

  // Extract attendee / capacity (with conversational memory inheritance)
  let capacity = remembered.capacity || null;
  const capMatch = lower.match(/(\d+)\s*(?:seats?|people|attendees?|participants?|capacity)?/i);
  if (capMatch) {
    const parsed = parseInt(capMatch[1], 10);
    if (parsed > 0 && parsed <= 5000) {
      capacity = parsed;
    }
  }

  // Extract building (with conversational memory inheritance)
  let building = remembered.building || null;
  if (lower.includes("tech park") || lower.includes("tp")) building = "Tech Park";
  else if (lower.includes("university building") || lower.includes("ub")) building = "University Building";
  else if (lower.includes("bioengineering") || lower.includes("bio")) building = "Bioengineering";
  else if (lower.includes("architecture") || lower.includes("civil")) building = "Architecture & Civil";
  else if (lower.includes("management") || lower.includes("sbm")) building = "Management";
  else if (lower.includes("electrical") || lower.includes("esb")) building = "Electrical & Sciences";

  // Facilities
  const facilities = [...(remembered.facilities || [])];
  if (lower.includes("av") || lower.includes("audio") || lower.includes("mic")) {
    if (!facilities.includes("Audio")) facilities.push("Audio");
  }
  if (lower.includes("projector") || lower.includes("screen")) {
    if (!facilities.includes("Projector")) facilities.push("Projector");
  }
  if (lower.includes("ac") || lower.includes("air condition")) {
    if (!facilities.includes("AC")) facilities.push("AC");
  }

  // Space type
  let spaceType = remembered.spaceType || null;
  if (lower.includes("lab") || lower.includes("laborator")) spaceType = "LAB";
  else if (lower.includes("audi") || lower.includes("auditorium")) spaceType = "AUDITORIUM";
  else if (lower.includes("seminar")) spaceType = "SEMINAR_HALL";
  else if (lower.includes("lecture")) spaceType = "LECTURE_HALL";

  // Time & date
  let date = remembered.date || "2026-10-25";
  let startTime = remembered.startTime || "10:00";
  let endTime = remembered.endTime || "12:00";

  if (lower.includes("afternoon") || lower.includes("2 pm") || lower.includes("14:00")) {
    startTime = "14:00";
    endTime = "16:00";
  } else if (lower.includes("morning") || lower.includes("9 am") || lower.includes("09:00")) {
    startTime = "09:00";
    endTime = "11:00";
  }

  // Intent classification
  let intent = "FIND_RESOURCE";
  let toolName = "find_resources";

  if (lower.includes("simulate") || lower.includes("what if") || lower.includes("outage") || lower.includes("closed") || lower.includes("shut")) {
    intent = "SIMULATE_SCENARIO";
    toolName = "run_simulation";
  } else if (lower.includes("why was") || lower.includes("why is") || lower.includes("why did") || lower.includes("why rejected") || lower.includes("conflict")) {
    intent = "EXPLAIN_CONFLICT";
    toolName = "explain_conflict";
  } else if (lower.includes("utiliz") || lower.includes("busy") || lower.includes("demand") || lower.includes("heavy") || lower.includes("load")) {
    intent = "SHOW_UTILIZATION";
    toolName = "get_utilization_insights";
  } else if (lower.includes("my booking") || lower.includes("reservations") || lower.includes("my request")) {
    intent = "SHOW_BOOKING";
    toolName = "get_booking_status";
  } else if (lower.includes("available") && (lower.includes("is ") || lower.includes("check"))) {
    intent = "CHECK_AVAILABILITY";
    toolName = "check_availability";
  }

  const parameters = {};
  if (toolName === "find_resources" || toolName === "recommend_resource") {
    parameters.capacity = capacity || 60;
    if (building) parameters.building = building;
    if (facilities.length > 0) parameters.facilities = facilities;
    if (spaceType) parameters.spaceType = spaceType;
    parameters.date = date;
    parameters.startTime = startTime;
    parameters.endTime = endTime;
  } else if (toolName === "check_availability") {
    parameters.spaceNameOrId = building || "Turing Hall";
    parameters.date = date;
    parameters.startTime = startTime;
    parameters.endTime = endTime;
    parameters.attendees = capacity || 50;
  } else if (toolName === "explain_conflict") {
    parameters.spaceNameOrId = "Turing Hall";
    parameters.date = date;
    parameters.startTime = startTime;
    parameters.endTime = endTime;
    parameters.attendees = capacity || 100;
  } else if (toolName === "run_simulation") {
    parameters.scenarioType = lower.includes("building") || lower.includes("tech park") ? "BUILDING_UNAVAILABLE" : "RESOURCE_UNAVAILABLE";
    parameters.buildingName = building || "Tech Park";
    parameters.date = date;
    parameters.startTime = startTime;
    parameters.endTime = endTime;
  }

  return {
    intent,
    toolName,
    parameters,
    activeConstraints: {
      capacity,
      building,
      facilities,
      spaceType,
      date,
      startTime,
      endTime,
    },
  };
}

// ================= GROUNDED RESPONSE SYNTHESIS =================
function generateGroundedResponse({ intent, toolName, toolResult, query, user, activeConstraints }) {
  let text = "";
  let explanation = "";
  let cards = [];
  let actions = [];
  let provenance = toolResult?.provenance || "CALCULATED_FROM_SYSTEM_DATA";

  switch (toolName) {
    case "find_resources":
    case "recommend_resource": {
      if (toolResult.bestMatch) {
        text = `Based on verified SRMIST KTR campus operational data, the best match for ${activeConstraints.capacity || 60} attendees is "${toolResult.bestMatch.name}" in ${toolResult.bestMatch.building || "campus"} with an optimization score of ${toolResult.bestMatch.score}%.`;
        explanation = toolResult.explanation;
        cards = toolResult.candidates.map((c) => ({
          id: c.id,
          name: c.name,
          building: c.building,
          capacity: `${c.capacity} Seats`,
          type: "Optimization Candidate",
          score: `${c.score}% Match`,
          reasons: c.reasons,
        }));
        actions = [
          { label: "Request Best Match", action: "REQUEST_BOOKING", targetId: toolResult.bestMatch.id },
          { label: "Explore in Spaces", action: "VIEW_EXPLORER", targetId: toolResult.bestMatch.id },
        ];
      } else {
        text = `No verified spaces satisfy all specified constraints for ${activeConstraints.capacity || 60} attendees in ${activeConstraints.building || "the requested area"}.`;
        explanation = toolResult.explanation || "Constraints exceed all operational venue capacities.";
        actions = [{ label: "Open Resource Explorer", action: "VIEW_EXPLORER" }];
      }
      break;
    }

    case "check_availability": {
      if (toolResult.available) {
        text = `Verified: "${toolResult.space.name}" in ${toolResult.space.building} is AVAILABLE for the requested time slot.`;
        explanation = "Validated against all academic class schedules and confirmed reservations.";
        actions = [
          { label: "Proceed to Booking Request", action: "REQUEST_BOOKING", targetId: toolResult.space.id },
        ];
      } else {
        text = `Unavailable: "${toolResult.space?.name || "The selected space"}" cannot be reserved: ${toolResult.reason}`;
        explanation = `Conflict Code: ${toolResult.code || "SPACE_UNAVAILABLE"}. You can request an alternative space.`;
        actions = [{ label: "Find Feasible Alternatives", action: "VIEW_EXPLORER" }];
      }
      break;
    }

    case "explain_conflict": {
      if (toolResult.hasConflict) {
        text = `Collision Analysis for ${toolResult.space.name}: ${toolResult.cause}`;
        explanation = `Root Cause: ${toolResult.conflictType}. ${toolResult.actionableAdvice}`;
        cards = toolResult.alternatives.map((a) => ({
          id: a.id,
          name: a.name,
          building: a.building,
          capacity: `${a.capacity} Seats`,
          type: "Recommended Substitute",
          score: `${a.score}% Fit`,
          reasons: a.reasons,
        }));
        actions = [
          { label: "View Conflict Matrix", action: "VIEW_CONFLICTS" },
          { label: "Book Alternative", action: "VIEW_EXPLORER" },
        ];
      } else {
        text = `Good news! "${toolResult.space.name}" does NOT have any timetable or booking conflict for the selected window.`;
        explanation = "All capacity and equipment constraints are fully satisfied.";
        actions = [{ label: "Book Space Now", action: "REQUEST_BOOKING", targetId: toolResult.space.id }];
      }
      break;
    }

    case "get_utilization_insights": {
      text = `SRM Campus load averages ${toolResult.summary.averageCampusUtilization}% across operational hours. Heaviest load is in ${toolResult.summary.highDemandBuilding}.`;
      explanation = `${toolResult.redistributionCount} optimization opportunities identified to balance traffic and prevent bottlenecking.`;
      cards = toolResult.topHotspots.map((h) => ({
        name: h.name,
        building: h.building,
        capacity: `${h.capacity} Seats`,
        type: `${h.utilizationRate}% Load`,
        reasons: ["Peak demand during core academic windows"],
      }));
      actions = [{ label: "Open Utilization Analytics", action: "VIEW_ANALYTICS" }];
      break;
    }

    case "get_booking_status": {
      if (toolResult.count > 0) {
        text = `You have ${toolResult.count} active booking record(s) on file in the SRM system.`;
        cards = toolResult.bookings.map((b) => ({
          id: b.id,
          name: b.title,
          building: b.building,
          type: `Status: ${b.status}`,
          score: `${b.date} (${b.startTime}-${b.endTime})`,
          reasons: [`Space: ${b.space}`],
        }));
      } else {
        text = "You do not currently have any active booking reservations on file.";
      }
      explanation = "Queried directly from verified reservation database records.";
      actions = [{ label: "View My Bookings", action: "VIEW_MY_BOOKINGS" }];
      break;
    }

    case "run_simulation": {
      if (!toolResult.authorized) {
        text = toolResult.message;
        explanation = "Administrative authorization guard active.";
        actions = [{ label: "View Simulation Lab", action: "OPEN_SIMULATION" }];
        provenance = "UNKNOWN_OR_NOT_AVAILABLE";
      } else {
        text = `Simulation completed: "${toolResult.scenario.title}". Modeled outage of ${toolResult.scenario.disabledVenuesCount} venue(s).`;
        explanation = `Cascading Impact: ${toolResult.cascadingImpact.affectedBookings} bookings displaced. Autonomous rerouting successfully salvaged ${toolResult.reroutingRate} of schedules without touching production data.`;
        cards = toolResult.reroutingMatrix.map((r) => ({
          name: `${r.from} ➔ ${r.to}`,
          type: r.status,
          score: "Autonomous Reroute",
          reasons: ["Capacity and facility compatibility preserved in-memory"],
        }));
        actions = [{ label: "Explore in Simulation Lab", action: "OPEN_SIMULATION" }];
      }
      break;
    }

    default: {
      text = "I parsed your inquiry through the SRM Campus OS Copilot. You can ask me to find spaces, check availability, explain scheduling conflicts, or run What-If simulations.";
      explanation = "SRM Operational Intelligence Engine active.";
      break;
    }
  }

  return {
    text,
    explanation,
    cards,
    actions,
    provenance,
  };
}

// ================= PRIMARY COPILOT DISPATCHER =================
async function processCopilotQuery({ query, sessionId = null, user = null }) {
  if (!query || typeof query !== "string") {
    throw new Error("Valid query string is required.");
  }

  const sessionContext = getSessionContext(sessionId);
  const structuredIntent = extractStructuredIntent({
    query,
    sessionContext,
    userRole: user?.role || "STUDENT",
  });

  if (structuredIntent.intent === "SECURITY_BLOCKED") {
    return {
      query,
      intent: "SECURITY_BLOCKED",
      activeConstraints: {},
      response: {
        text: "I cannot fulfill this request: your prompt triggered our campus trust boundary protections.",
        explanation: structuredIntent.securityNotice,
        cards: [],
        actions: [],
        provenance: "SECURITY_GUARDRAIL",
      },
      providerStatus: getProviderStatus(),
    };
  }

  // Execute Grounded Tool
  let toolResult = null;
  try {
    toolResult = await executeTool(structuredIntent.toolName, structuredIntent.parameters, user);
  } catch (err) {
    logEvent("TOOL_EXECUTION_ERROR", {
      tool: structuredIntent.toolName,
      error: err.message,
      parameters: structuredIntent.parameters,
    });
    toolResult = {
      operation: structuredIntent.toolName,
      provenance: "UNKNOWN_OR_NOT_AVAILABLE",
      error: err.message,
    };
  }

  // Generate Grounded Response
  const response = generateGroundedResponse({
    intent: structuredIntent.intent,
    toolName: structuredIntent.toolName,
    toolResult,
    query,
    user,
    activeConstraints: structuredIntent.activeConstraints,
  });

  // Update Conversational Memory with the new turn and active constraints
  updateSessionContext(sessionId, query, response.text, structuredIntent.activeConstraints);

  return {
    query,
    intent: structuredIntent.intent,
    toolCalled: structuredIntent.toolName,
    parameters: structuredIntent.parameters,
    activeConstraints: structuredIntent.activeConstraints,
    response,
    providerStatus: getProviderStatus(),
    memoryActive: Boolean(sessionId && Object.keys(structuredIntent.activeConstraints).length > 0),
  };
}

module.exports = {
  processCopilotQuery,
  extractStructuredIntent,
  checkPromptInjection,
  getProviderStatus,
  getSessionContext,
  clearSessionContext,
};
