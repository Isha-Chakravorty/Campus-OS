/**
 * Grounded AI Tool Registry for SRM Campus OS
 * Exposes a strictly restricted set of campus operational tools.
 * 
 * Rules:
 * 1. The LLM NEVER directly queries the database.
 * 2. Parameters are strictly validated against tool schemas before execution.
 * 3. Role-based authorization is verified before privileged operations (e.g., simulation).
 * 4. All returned data includes explicit provenance markers.
 */

const prisma = require("../../prismaClient");
const { getResourceRecommendations } = require("../intelligence/resourceRecommendationService");
const { resolveConflict } = require("../intelligence/conflictResolutionService");
const { getUtilizationInsights } = require("../intelligence/utilizationInsightService");
const { runSimulation } = require("../intelligence/simulationService");
const { checkSpaceAvailability, findAlternativeSpaces } = require("../spaceAvailabilityService");
const { logEvent } = require("../observability");

// ================= TOOL DEFINITIONS & SCHEMAS =================
const TOOL_DEFINITIONS = [
  {
    name: "find_resources",
    description: "Search and rank available spaces matching capacity, building, and facility requirements.",
    parameters: {
      type: "object",
      properties: {
        capacity: { type: "integer", minimum: 1, maximum: 5000, description: "Expected attendees or seating capacity required" },
        building: { type: "string", description: "Preferred campus building (e.g. Tech Park, University Building)" },
        spaceType: { type: "string", enum: ["AUDITORIUM", "SEMINAR_HALL", "CLASSROOM", "LAB", "CONFERENCE_HALL"] },
        facilities: { type: "array", items: { type: "string" }, description: "Required facilities like Audio, Projector, AC" },
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Event date in YYYY-MM-DD" },
        startTime: { type: "string", pattern: "^\\d{2}:\\d{2}$", description: "Start time in HH:MM" },
        endTime: { type: "string", pattern: "^\\d{2}:\\d{2}$", description: "End time in HH:MM" },
      },
      required: ["capacity"],
    },
  },
  {
    name: "check_availability",
    description: "Check if a specific space or venue is available for a time slot without collision.",
    parameters: {
      type: "object",
      properties: {
        spaceNameOrId: { type: ["string", "integer"], description: "Name or numeric ID of the space" },
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        startTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        endTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        attendees: { type: "integer", minimum: 1, maximum: 5000 },
      },
      required: ["spaceNameOrId", "date", "startTime", "endTime"],
    },
  },
  {
    name: "recommend_resource",
    description: "Multi-criteria optimization recommendation ranking candidates by capacity fit and campus balance.",
    parameters: {
      type: "object",
      properties: {
        capacity: { type: "integer", minimum: 1, maximum: 5000 },
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        startTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        endTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        building: { type: "string" },
        facilities: { type: "array", items: { type: "string" } },
      },
      required: ["capacity", "date", "startTime", "endTime"],
    },
  },
  {
    name: "explain_conflict",
    description: "Analyze why a space cannot be booked (timetable collision or overlapping reservation) and provide alternatives.",
    parameters: {
      type: "object",
      properties: {
        spaceNameOrId: { type: ["string", "integer"] },
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        startTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        endTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        attendees: { type: "integer" },
      },
      required: ["spaceNameOrId", "date", "startTime", "endTime"],
    },
  },
  {
    name: "get_utilization_insights",
    description: "Retrieve campus-wide utilization statistics, demand concentration, and redistribution opportunities.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_booking_status",
    description: "Retrieve user's active campus bookings or pending administrative requests.",
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["PENDING", "APPROVED", "CONFIRMED", "REJECTED", "CANCELLED"] },
      },
    },
  },
  {
    name: "run_simulation",
    description: "Model hypothetical campus disruption scenarios (venue shutdown or building outage) in memory. ADMIN ONLY.",
    parameters: {
      type: "object",
      properties: {
        scenarioType: { type: "string", enum: ["RESOURCE_UNAVAILABLE", "BUILDING_UNAVAILABLE", "MASS_EXAM_SPIKE"] },
        buildingName: { type: "string" },
        resourceNameOrId: { type: ["string", "integer"] },
        date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
        startTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
        endTime: { type: "string", pattern: "^\\d{2}:\\d{2}$" },
      },
      required: ["scenarioType"],
    },
  },
];

// ================= SCHEMA VALIDATION =================
function validateParameters(toolName, params = {}) {
  const tool = TOOL_DEFINITIONS.find((t) => t.name === toolName);
  if (!tool) {
    return { valid: false, error: `Unknown tool: '${toolName}'` };
  }

  // Check required
  const required = tool.parameters.required || [];
  for (const field of required) {
    if (params[field] === undefined || params[field] === null || params[field] === "") {
      return { valid: false, error: `Missing required parameter '${field}' for tool '${toolName}'.` };
    }
  }

  // Type & bounds check
  if (params.capacity !== undefined) {
    const cap = parseInt(params.capacity, 10);
    if (isNaN(cap) || cap < 1 || cap > 5000) {
      return { valid: false, error: `Capacity must be an integer between 1 and 5000 (received: ${params.capacity}).` };
    }
  }

  if (params.attendees !== undefined) {
    const att = parseInt(params.attendees, 10);
    if (isNaN(att) || att < 1 || att > 5000) {
      return { valid: false, error: `Attendees must be an integer between 1 and 5000 (received: ${params.attendees}).` };
    }
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (params.date && !dateRegex.test(params.date)) {
    return { valid: false, error: `Date must match YYYY-MM-DD format (received: ${params.date}).` };
  }

  const timeRegex = /^\d{2}:\d{2}$/;
  if (params.startTime && !timeRegex.test(params.startTime)) {
    return { valid: false, error: `startTime must match HH:MM format (received: ${params.startTime}).` };
  }
  if (params.endTime && !timeRegex.test(params.endTime)) {
    return { valid: false, error: `endTime must match HH:MM format (received: ${params.endTime}).` };
  }

  return { valid: true };
}

// ================= TOOL DISPATCHER =================
async function executeTool(toolName, rawParams, user = null) {
  const validation = validateParameters(toolName, rawParams);
  if (!validation.valid) {
    throw new Error(`Tool validation error: ${validation.error}`);
  }

  logEvent("AI_TOOL_CALL", {
    tool: toolName,
    userId: user?.id,
    userRole: user?.role,
    parameters: rawParams,
  });

  switch (toolName) {
    case "find_resources":
    case "recommend_resource": {
      const recs = await getResourceRecommendations({
        eventDate: rawParams.date || "2026-10-25",
        startTime: rawParams.startTime || "10:00",
        endTime: rawParams.endTime || "12:00",
        expectedAttendees: rawParams.capacity || rawParams.attendees || 60,
        spaceType: rawParams.spaceType || null,
        requiredFacilities: Array.isArray(rawParams.facilities) ? rawParams.facilities : [],
        preferredBuilding: rawParams.building || null,
        limit: 3,
      });

      return {
        operation: toolName,
        provenance: "CALCULATED_FROM_SYSTEM_DATA",
        bestMatch: recs.bestMatch ? {
          id: recs.bestMatch.resource.id,
          name: recs.bestMatch.resource.name,
          building: recs.bestMatch.resource.building?.name,
          capacity: recs.bestMatch.resource.capacity,
          score: recs.bestMatch.score,
          efficiency: recs.bestMatch.capacityEfficiency?.percentage,
          reasons: recs.bestMatch.reasons,
        } : null,
        candidates: recs.candidates.map((c) => ({
          id: c.resource.id,
          name: c.resource.name,
          building: c.resource.building?.name,
          capacity: c.resource.capacity,
          score: c.score,
          reasons: c.reasons,
        })),
        explanation: recs.explanationSummary,
      };
    }

    case "check_availability": {
      const allSpaces = await prisma.space.findMany({ include: { building: true } });
      let space = null;
      if (typeof rawParams.spaceNameOrId === "number" || !isNaN(parseInt(rawParams.spaceNameOrId, 10))) {
        space = allSpaces.find((s) => s.id === parseInt(rawParams.spaceNameOrId, 10));
      } else {
        const queryLower = String(rawParams.spaceNameOrId).toLowerCase();
        space = allSpaces.find((s) => s.name.toLowerCase().includes(queryLower));
      }

      if (!space) {
        return {
          operation: "check_availability",
          provenance: "UNKNOWN_OR_NOT_AVAILABLE",
          available: false,
          reason: `No space found matching '${rawParams.spaceNameOrId}' in SRM campus database.`,
        };
      }

      const avail = await checkSpaceAvailability({
        spaceId: space.id,
        eventDate: rawParams.date,
        startTime: rawParams.startTime,
        endTime: rawParams.endTime,
        expectedAttendees: rawParams.attendees || 50,
      });

      return {
        operation: "check_availability",
        provenance: "VERIFIED_CAMPUS_DATA",
        space: { id: space.id, name: space.name, building: space.building?.name, capacity: space.capacity },
        available: avail.available,
        reason: avail.reason,
        code: avail.code,
      };
    }

    case "explain_conflict": {
      const allSpaces = await prisma.space.findMany({ include: { building: true } });
      let space = null;
      if (rawParams.spaceNameOrId) {
        const q = String(rawParams.spaceNameOrId).toLowerCase();
        space = allSpaces.find((s) => s.id === parseInt(rawParams.spaceNameOrId, 10) || s.name.toLowerCase().includes(q));
      }
      if (!space) space = allSpaces[0];

      const resolution = await resolveConflict({
        spaceId: space.id,
        eventDate: rawParams.date || "2026-10-25",
        startTime: rawParams.startTime || "10:00",
        endTime: rawParams.endTime || "12:00",
        expectedAttendees: rawParams.attendees || 100,
      });

      return {
        operation: "explain_conflict",
        provenance: "CALCULATED_FROM_SYSTEM_DATA",
        space: { id: space.id, name: space.name, building: space.building?.name },
        hasConflict: resolution.hasConflict,
        conflictType: resolution.conflictType,
        cause: resolution.cause,
        actionableAdvice: resolution.actionableAdvice,
        alternatives: resolution.alternatives.map((a) => ({
          id: a.resource.id,
          name: a.resource.name,
          building: a.resource.building?.name,
          capacity: a.resource.capacity,
          score: a.score,
          reasons: a.reasons,
        })),
      };
    }

    case "get_utilization_insights": {
      const insights = await getUtilizationInsights();
      return {
        operation: "get_utilization_insights",
        provenance: "CALCULATED_FROM_SYSTEM_DATA",
        summary: insights.summary,
        topHotspots: insights.heavilyUtilizedSpaces.slice(0, 3).map((s) => ({
          name: s.name,
          building: s.building,
          capacity: s.capacity,
          utilizationRate: s.utilizationRate,
        })),
        redistributionCount: insights.redistributionOpportunities.length,
      };
    }

    case "get_booking_status": {
      if (!user) {
        return {
          operation: "get_booking_status",
          provenance: "UNKNOWN_OR_NOT_AVAILABLE",
          bookings: [],
          message: "Authentication required to query user bookings.",
        };
      }

      const where = { userId: user.id };
      if (rawParams.status) where.status = rawParams.status;

      const bookings = await prisma.booking.findMany({
        where,
        include: { space: { include: { building: true } } },
        orderBy: { date: "desc" },
        take: 5,
      });

      return {
        operation: "get_booking_status",
        provenance: "VERIFIED_CAMPUS_DATA",
        count: bookings.length,
        bookings: bookings.map((b) => ({
          id: b.id,
          title: b.title,
          space: b.space?.name,
          building: b.space?.building?.name,
          date: b.date,
          startTime: b.startTime,
          endTime: b.endTime,
          status: b.status,
        })),
      };
    }

    case "run_simulation": {
      // Role-based privilege check: Admin only
      if (!user || user.role !== "ADMIN") {
        return {
          operation: "run_simulation",
          provenance: "UNKNOWN_OR_NOT_AVAILABLE",
          authorized: false,
          message: "Simulation operations require administrative privileges. Non-admin users can view simulation results via the Simulation Lab.",
        };
      }

      const simResult = await runSimulation({
        scenarioType: rawParams.scenarioType || "RESOURCE_UNAVAILABLE",
        buildingName: rawParams.buildingName || "Tech Park",
        date: rawParams.date || "2026-10-25",
        startTime: rawParams.startTime || "10:00",
        endTime: rawParams.endTime || "12:00",
      });

      return {
        operation: "run_simulation",
        provenance: "SIMULATION_RESULT",
        authorized: true,
        scenario: simResult.scenario,
        cascadingImpact: simResult.cascadingImpactSummary,
        reroutingRate: simResult.after.reroutingSuccessRate,
        reroutingMatrix: simResult.reroutingMatrix.slice(0, 3).map((r) => ({
          from: r.originalSpace.name,
          to: r.recommendedAlternative?.name || "None",
          status: r.recoveryStatus,
        })),
      };
    }

    default:
      throw new Error(`Tool '${toolName}' not implemented in registry.`);
  }
}

module.exports = {
  TOOL_DEFINITIONS,
  validateParameters,
  executeTool,
};
