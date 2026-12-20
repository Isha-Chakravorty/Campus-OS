/**
 * Campus Query Service for SRM Campus OS (AI Campus Copilot Engine)
 * Bridges user natural language queries with the LLM abstraction, grounded tool registry,
 * and zero-hallucination execution layers.
 */

const { processCopilotQuery, extractStructuredIntent } = require("../ai/llmService");

/**
 * Extracts entities from natural language text (Backward-compatible helper)
 */
function extractEntities(text) {
  const lower = text.toLowerCase();

  // Extract attendee count
  let attendees = 0;
  const numMatch = lower.match(/(\d+)\s*(?:seats?|people|attendees?|participants?|capacity)?/i);
  if (numMatch) {
    const parsed = parseInt(numMatch[1], 10);
    if (parsed > 0 && parsed <= 5000) attendees = parsed;
  }

  // Extract building
  let building = null;
  if (lower.includes("tech park") || lower.includes("tp")) building = "Tech Park";
  else if (lower.includes("university building") || lower.includes("ub")) building = "University Building";
  else if (lower.includes("bioengineering") || lower.includes("bio")) building = "Bioengineering";
  else if (lower.includes("architecture") || lower.includes("civil")) building = "Architecture & Civil";
  else if (lower.includes("management") || lower.includes("sbm")) building = "Management";
  else if (lower.includes("electrical") || lower.includes("esb")) building = "Electrical & Sciences";

  // Extract facilities
  const facilities = [];
  if (lower.includes("av") || lower.includes("audio") || lower.includes("mic")) facilities.push("Audio");
  if (lower.includes("projector") || lower.includes("screen")) facilities.push("Projector");
  if (lower.includes("ac") || lower.includes("air condition")) facilities.push("AC");

  // Extract space type
  let spaceType = null;
  if (lower.includes("lab") || lower.includes("laborator")) spaceType = "LAB";
  else if (lower.includes("audi") || lower.includes("auditorium")) spaceType = "AUDITORIUM";
  else if (lower.includes("seminar")) spaceType = "SEMINAR_HALL";
  else if (lower.includes("lecture")) spaceType = "LECTURE_HALL";

  // Default standard operational date & times
  const date = "2026-10-25";
  let startTime = "10:00";
  let endTime = "12:00";

  if (lower.includes("afternoon") || lower.includes("2 pm") || lower.includes("14:00")) {
    startTime = "14:00";
    endTime = "16:00";
  } else if (lower.includes("morning") || lower.includes("9 am") || lower.includes("09:00")) {
    startTime = "09:00";
    endTime = "11:00";
  }

  return {
    attendees,
    building,
    facilities,
    spaceType,
    date,
    startTime,
    endTime,
  };
}

/**
 * Identifies structured intent from natural query (Backward-compatible helper)
 */
function classifyIntent(text) {
  const structured = extractStructuredIntent({ query: text });
  return structured.intent;
}

/**
 * Primary Natural Language Query Pipeline for SRM Campus OS
 * Dispatches through the Grounded LLM Service with Conversational Memory
 */
async function processCampusQuery({ query, sessionId = null, user = null }) {
  if (!query || typeof query !== "string") {
    throw new Error("Valid text query required.");
  }

  const copilotResult = await processCopilotQuery({ query, sessionId, user });

  // Expose backward-compatible fields alongside the new LLM & memory architecture
  return {
    query: copilotResult.query,
    intent: copilotResult.intent,
    entities: {
      attendees: copilotResult.activeConstraints.capacity || 0,
      building: copilotResult.activeConstraints.building || null,
      facilities: copilotResult.activeConstraints.facilities || [],
      spaceType: copilotResult.activeConstraints.spaceType || null,
      date: copilotResult.activeConstraints.date || "2026-10-25",
      startTime: copilotResult.activeConstraints.startTime || "10:00",
      endTime: copilotResult.activeConstraints.endTime || "12:00",
    },
    activeConstraints: copilotResult.activeConstraints,
    toolCalled: copilotResult.toolCalled,
    parameters: copilotResult.parameters,
    response: {
      text: copilotResult.response.text,
      explanation: copilotResult.response.explanation,
      cards: copilotResult.response.cards,
      actions: copilotResult.response.actions,
      provenance: copilotResult.response.provenance,
      modelEngine: copilotResult.providerStatus.provider,
    },
    providerStatus: copilotResult.providerStatus,
    memoryActive: copilotResult.memoryActive,
  };
}

module.exports = {
  processCampusQuery,
  classifyIntent,
  extractEntities,
};
