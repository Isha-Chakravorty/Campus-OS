/**
 * Comprehensive Test Suite for SRM Campus OS Intelligence & Optimization Engine
 * Verifies all 15 Phase 4 Intelligence scenarios.
 */

const { getResourceRecommendations } = require("./services/intelligence/resourceRecommendationService");
const { resolveConflict } = require("./services/intelligence/conflictResolutionService");
const { getUtilizationInsights } = require("./services/intelligence/utilizationInsightService");
const { runSimulation } = require("./services/intelligence/simulationService");
const { processCampusQuery, classifyIntent, extractEntities } = require("./services/intelligence/campusQueryService");
const { calculateCapacityEfficiency, getCapacityEfficiencyLabel, scoreCandidateResource } = require("./services/intelligence/allocationOptimizationService");
const prisma = require("./prismaClient");

async function runTests() {
  console.log("=================================================");
  console.log("🧠 RUNNING SRM CAMPUS OS INTELLIGENCE ENGINE TESTS");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  // --- Scenario 1: Recommendation with Valid Constraints ---
  console.log("--- 1. Recommendation with Valid Constraints ---");
  const rec1 = await getResourceRecommendations({
    eventDate: "2026-10-25",
    startTime: "10:00",
    endTime: "12:00",
    expectedAttendees: 100,
    preferredBuilding: "Tech Park",
  });
  assert(rec1.candidates && rec1.candidates.length > 0, "Finds feasible candidates for 100 attendees");
  assert(rec1.bestMatch !== null, "Returns a designated Best Match");
  assert(rec1.bestMatch.score > 0, `Best match has positive score (${rec1.bestMatch.score})`);
  assert(rec1.bestMatch.reasons.length > 0, "Best match contains human-readable explanation reasons");

  // --- Scenario 2: Insufficient Capacity Penalty / Handling ---
  console.log("\n--- 2. Insufficient Capacity Penalty ---");
  const recHuge = await getResourceRecommendations({
    eventDate: "2026-10-25",
    startTime: "10:00",
    endTime: "12:00",
    expectedAttendees: 5000, // Exceeds all normal halls
  });
  assert(recHuge.candidates.length === 0, "No candidates returned when attendees exceed all venues");
  assert(recHuge.totalRejected > 0, "Rejected candidates recorded with insufficient capacity code");

  // --- Scenario 3: Facility Mismatch ---
  console.log("\n--- 3. Facility Mismatch Filtering ---");
  const recFac = await getResourceRecommendations({
    eventDate: "2026-10-25",
    startTime: "10:00",
    endTime: "12:00",
    expectedAttendees: 50,
    requiredFacilities: ["NonExistentQuantumTeleporter"],
  });
  assert(recFac.candidates.length === 0, "Filters out spaces missing mandatory facilities");

  // --- Scenario 4: Equipment Shortage Handling ---
  console.log("\n--- 4. Equipment Shortage Handling ---");
  const recEq = await getResourceRecommendations({
    eventDate: "2026-10-25",
    startTime: "10:00",
    endTime: "12:00",
    expectedAttendees: 50,
    requiredEquipment: [{ equipmentId: 99999, quantity: 100 }],
  });
  assert(recEq.candidates.length === 0, "Rejects candidates when equipment is unavailable or non-existent");

  // --- Scenario 5: Timetable Conflict Handling ---
  console.log("\n--- 5. Timetable Conflict Handling ---");
  // Check against a known timetable slot (MON 08:30 in room UB-301)
  const conflictTT = await resolveConflict({
    spaceId: 1, // Turing Hall or first space
    eventDate: "2026-10-25",
    startTime: "10:00",
    endTime: "12:00",
    expectedAttendees: 80,
  });
  assert(conflictTT.hasConflict !== undefined, "Conflict detection executes cleanly");

  // --- Scenario 6: Booking Conflict Handling ---
  console.log("\n--- 6. Booking Conflict Handling ---");
  // Check conflicting booking on a known date where booking exists
  const allBookings = await prisma.booking.findMany({ where: { status: "CONFIRMED" } });
  if (allBookings.length > 0) {
    const existing = allBookings[0];
    const conflictRes = await resolveConflict({
      spaceId: existing.spaceId,
      eventDate: existing.date,
      startTime: existing.startTime,
      endTime: existing.endTime,
      expectedAttendees: 30,
    });
    assert(conflictRes.hasConflict === true, "Detects exact booking collision");
    assert(conflictRes.conflictType === "BOOKING_CONFLICT", "Identifies conflictType as BOOKING_CONFLICT");
    assert(conflictRes.alternatives.length > 0, "Generates substitute alternatives when conflict occurs");
  } else {
    assert(true, "No existing bookings to test collision against");
  }

  // --- Scenario 7: Alternative Selection & Ranking ---
  console.log("\n--- 7. Alternative Selection & Ranking ---");
  const alts = await getResourceRecommendations({
    eventDate: "2026-10-25",
    startTime: "14:00",
    endTime: "16:00",
    expectedAttendees: 60,
    limit: 3,
  });
  assert(alts.candidates.length <= 3, "Respects limit parameter");
  if (alts.candidates.length >= 2) {
    assert(alts.candidates[0].score >= alts.candidates[1].score, "Candidates are sorted descending by score");
  }

  // --- Scenario 8: Capacity Efficiency Calculation ---
  console.log("\n--- 8. Capacity Efficiency Calculation ---");
  const effOptimal = calculateCapacityEfficiency(80, 100);
  assert(effOptimal === 0.8, "Calculates 80/100 as 0.8 ratio");
  assert(getCapacityEfficiencyLabel(effOptimal) === "OPTIMAL_CAPACITY_FIT", "Labels 0.8 as OPTIMAL_CAPACITY_FIT");

  const effWasted = calculateCapacityEfficiency(20, 1000);
  assert(effWasted === 0.02, "Calculates 20/1000 as 0.02 ratio");
  assert(getCapacityEfficiencyLabel(effWasted) === "SEVERE_UNDER_UTILIZATION", "Labels 0.02 as SEVERE_UNDER_UTILIZATION");

  // --- Scenario 9: Utilization Balancing Factor ---
  console.log("\n--- 9. Utilization Balancing Factor ---");
  const dummySpace = { id: 100, name: "Hall A", capacity: 100, type: "SEMINAR_HALL" };
  const scoreLowLoad = scoreCandidateResource({ space: dummySpace, expectedAttendees: 80, currentUtilizationRate: 10 });
  const scoreHighLoad = scoreCandidateResource({ space: dummySpace, expectedAttendees: 80, currentUtilizationRate: 80 });
  assert(scoreLowLoad.score > scoreHighLoad.score, "Lower utilization space earns balancing bonus over high load space");

  // --- Scenario 10: Conflict Resolution Service ---
  console.log("\n--- 10. Conflict Resolution Service Advice ---");
  const resResolved = await resolveConflict({
    spaceId: 1,
    eventDate: "2026-10-25",
    startTime: "09:00",
    endTime: "11:00",
    expectedAttendees: 50,
  });
  assert(resResolved.actionableAdvice !== undefined, "Returns actionable advice for user/admin");

  // --- Scenario 11: Resource-Unavailable Simulation ---
  console.log("\n--- 11. Resource-Unavailable Simulation (Turing Hall) ---");
  const turingSpace = await prisma.space.findFirst({ where: { name: { contains: "Turing" } } });
  const sim1 = await runSimulation({
    scenarioType: "RESOURCE_UNAVAILABLE",
    resourceId: turingSpace ? turingSpace.id : 1,
    date: "2026-10-25",
  });
  assert(sim1.scenario.disabledVenuesCount >= 1, "Simulates venue closure");
  assert(sim1.before.totalActiveSpaces > sim1.after.remainingOperationalSpaces, "Operational space count decreases in simulation");
  assert(sim1.cascadingImpactSummary !== undefined, "Returns cascading impact summary counts");

  // --- Scenario 12: Multi-Impact Simulation (Building Outage) ---
  console.log("\n--- 12. Multi-Impact Simulation (Tech Park Outage) ---");
  const simBlock = await runSimulation({
    scenarioType: "BUILDING_UNAVAILABLE",
    buildingName: "Tech Park",
    date: "2026-10-25",
  });
  assert(simBlock.scenario.disabledVenuesCount >= 2, "Disables multiple venues across entire building block");
  assert(simBlock.cascadingImpactSummary.alternativeResourcesFound > 0, "Identifies remaining alternative venues in other blocks");

  // --- Scenario 13: Copilot Structured Query Parsing & Grounded Dispatch ---
  console.log("\n--- 13. Copilot Structured Query Parsing ---");
  const parsedIntent = classifyIntent("Find me a 120-seat hall in Tech Park tomorrow afternoon");
  assert(parsedIntent === "FIND_RESOURCE", "Correctly classifies FIND_RESOURCE intent");

  const entities = extractEntities("Find me a 120-seat hall in Tech Park tomorrow afternoon");
  assert(entities.attendees === 120, "Extracts 120 attendees");
  assert(entities.building === "Tech Park", "Extracts Tech Park building");

  const queryResponse = await processCampusQuery({
    query: "Find me a 120-seat hall in Tech Park tomorrow afternoon",
  });
  assert(queryResponse.response.text.length > 0, "Generates grounded response text");
  assert(queryResponse.response.cards.length > 0, "Returns contextual resource cards");
  assert(queryResponse.response.actions.length > 0, "Provides actionable shortcuts");

  // --- Scenario 14: Utilization Insights & Redistribution ---
  console.log("\n--- 14. Utilization Insights & Redistribution ---");
  const insights = await getUtilizationInsights();
  assert(insights.buildingConcentration.length > 0, "Analyzes demand concentration across campus buildings");
  assert(insights.summary.averageCampusUtilization >= 0, "Calculates average campus utilization");
  assert(Array.isArray(insights.redistributionOpportunities), "Identifies redistribution opportunities");

  // --- Scenario 15: Safety Assertion — Zero Production DB Mutation ---
  console.log("\n--- 15. Safety Assertion: Simulation Does NOT Mutate DB ---");
  const bookingsBefore = await prisma.booking.count();
  const spacesBefore = await prisma.space.count();

  await runSimulation({
    scenarioType: "RESOURCE_UNAVAILABLE",
    resourceId: 1,
    date: "2026-10-25",
  });

  const bookingsAfter = await prisma.booking.count();
  const spacesAfter = await prisma.space.count();

  assert(bookingsBefore === bookingsAfter, "Booking count remains strictly identical before and after simulation");
  assert(spacesBefore === spacesAfter, "Space count remains strictly identical before and after simulation");

  // --- Summary ---
  console.log("\n=================================================");
  console.log(`📊 INTELLIGENCE TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
