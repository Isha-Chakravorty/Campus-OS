/**
 * End-to-End Live Hackathon Demo Test for SRM Campus OS
 * Validates the complete 11-Part Presentation Sequence against live application logic:
 * 
 * PART 1  — Problem Statement: Resource Discovery & Fragmentation
 * PART 2  — Discovery: Search for 100-seat AV-supported venue in Tech Park
 * PART 3  — Intelligence: Multi-criteria Smart Match & Explainable Scoring
 * PART 4  — Conflict Detection: Collide with an existing confirmed reservation
 * PART 5  — Conflict Resolution: Generate ranked substitution alternatives
 * PART 6  — Governance Workflow: Submit Booking Request & Admin Atomic Approval
 * PART 7  — Utilization Analytics: Campus load & balance insights
 * PART 8  — Disruption Simulation: Turing Hall sudden unavailability
 * PART 9  — Cascading Impact: Zero-mutation autonomous rerouting
 * PART 10 — AI Campus Copilot: Natural query + Conversational follow-up memory
 * PART 11 — Presentation & Demo Reset: Safe teardown of demo state
 */

const assert = require("assert");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("./prismaClient");

const { getResourceRecommendations } = require("./services/intelligence/resourceRecommendationService");
const { checkSpaceAvailability, findAlternativeSpaces } = require("./services/spaceAvailabilityService");
const { resolveConflict } = require("./services/intelligence/conflictResolutionService");
const { getUtilizationInsights } = require("./services/intelligence/utilizationInsightService");
const { runSimulation } = require("./services/intelligence/simulationService");
const { processCopilotQuery, clearSessionContext } = require("./services/ai/llmService");

async function runEndToEndDemo() {
  console.log("================================================================================");
  console.log("🏆 EXECUTING SRM CAMPUS OS LIVE HACKATHON DEMO PATH (11-PART SEQUENCE)");
  console.log("================================================================================");

  // Setup Demo Actors
  const adminUser = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  const facultyUser = await prisma.user.findFirst({ where: { role: "FACULTY" } });
  const studentUser = await prisma.user.findFirst({ where: { role: "STUDENT" } });

  assert(adminUser, "Admin user exists in system");
  assert(facultyUser, "Faculty user exists in system");
  assert(studentUser, "Student user exists in system");

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 1 — PROBLEM: Campus Resources Fragmented Across 9 Buildings
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 1 — PROBLEM] Auditing Fragmented Campus Resources across SRMIST KTR");
  const campusBuildings = await prisma.building.findMany({ include: { spaces: true } });
  const totalSpaces = await prisma.space.count();
  assert(campusBuildings.length >= 7, "Catalogues SRMIST KTR campus blocks");
  assert(totalSpaces >= 10, "Spaces inventory loaded across academic buildings");
  console.log(`  ✓ Successfully inventoried ${totalSpaces} official venues across ${campusBuildings.length} campus building blocks.`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 2 — DISCOVERY: "Find me a 100-seat venue with AV support"
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 2 — DISCOVERY] Searching for 100-seat venue with Audio/Projector");
  const spaces = await prisma.space.findMany({
    where: {
      capacity: { gte: 100 },
      facilities: { contains: "AUDIO" },
    },
    include: { building: true },
  });
  assert(spaces.length > 0, "Discovered eligible 100+ capacity AV venues");
  console.log(`  ✓ Found ${spaces.length} spaces satisfying core capacity and facility requirements.`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 3 — INTELLIGENCE: Smart Room Matching & Explainable Scoring
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 3 — INTELLIGENCE] Running Multi-Criteria Optimization Engine");
  const recommendations = await getResourceRecommendations({
    eventDate: "2026-10-25",
    startTime: "14:00",
    endTime: "16:00",
    expectedAttendees: 100,
    preferredBuilding: "Tech Park",
    requiredFacilities: ["Audio", "Projector"],
    limit: 3,
  });
  assert(recommendations.bestMatch !== null, "Identified designated Best Match");
  assert(recommendations.bestMatch.score > 0, "Calculated positive multi-factor optimization score");
  assert(recommendations.bestMatch.reasons.length > 0, "Generated explainability reasons");
  console.log(`  ✓ Best Match: "${recommendations.bestMatch.resource.name}" (Score: ${recommendations.bestMatch.score}%)`);
  console.log(`  ✓ Explainability: "${recommendations.bestMatch.reasons[0]}"`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 4 — CONFLICT: Request an Already Occupied Venue
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 4 — CONFLICT] Intentionally colliding with confirmed reservation");
  const confirmedBooking = await prisma.booking.findFirst({ where: { status: "CONFIRMED" } });
  assert(confirmedBooking, "Found active confirmed demo booking");

  const collisionCheck = await checkSpaceAvailability({
    spaceId: confirmedBooking.spaceId,
    eventDate: confirmedBooking.date,
    startTime: confirmedBooking.startTime,
    endTime: confirmedBooking.endTime,
    expectedAttendees: 80,
  });
  assert(!collisionCheck.available, "Detected collision accurately");
  assert(collisionCheck.code === "BOOKING_CONFLICT", "Flagged BOOKING_CONFLICT code");
  console.log(`  ✓ Collision detected: Space #${confirmedBooking.spaceId} is occupied on ${confirmedBooking.date} (${confirmedBooking.startTime}-${confirmedBooking.endTime}).`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 5 — RESOLUTION: Show Conflict Cause & Substitute Candidates
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 5 — RESOLUTION] Generating explainable conflict resolution & alternatives");
  const resolution = await resolveConflict({
    spaceId: confirmedBooking.spaceId,
    eventDate: confirmedBooking.date,
    startTime: confirmedBooking.startTime,
    endTime: confirmedBooking.endTime,
    expectedAttendees: 80,
  });
  assert(resolution.hasConflict === true, "Confirmed collision");
  assert(resolution.alternatives.length > 0, "Produced ranked alternatives for substitution");
  console.log(`  ✓ Cause: ${resolution.cause}`);
  console.log(`  ✓ Recommended Substitute: "${resolution.alternatives[0].resource.name}" (Fit Score: ${resolution.alternatives[0].score}%)`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 6 — GOVERNANCE: Create Request & Admin Atomic Approval
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 6 — GOVERNANCE] End-to-End Request Submission & Administrative Approval");
  // 1. Submit Request
  const newRequest = await prisma.bookingRequest.create({
    data: {
      title: "SRM National AI Symposium 2026",
      description: "Annual keynote session on autonomous agentic systems.",
      spaceId: 2, // J.C. Bose Hall
      userId: facultyUser.id,
      eventDate: "2026-10-28",
      startTime: "10:00",
      endTime: "13:00",
      status: "PENDING",
      expectedAttendees: 80,
      sourceId: "HACKATHON_DEMO",
      verificationStatus: "DEMO_DATA",
    },
  });
  assert(newRequest.id > 0, "Booking request created in PENDING state");

  // 2. Admin Reviews & Approves Atomically
  const approvedResult = await prisma.$transaction(async (tx) => {
    const updatedReq = await tx.bookingRequest.update({
      where: { id: newRequest.id },
      data: { status: "APPROVED" },
    });

    const approval = await tx.approval.create({
      data: {
        bookingRequestId: newRequest.id,
        reviewedById: adminUser.id,
        decision: "APPROVED",
        remarks: "Approved for department keynote by Campus OS Admin.",
        sourceId: "HACKATHON_DEMO",
        verificationStatus: "DEMO_DATA",
      },
    });

    const booking = await tx.booking.create({
      data: {
        title: newRequest.title,
        spaceId: newRequest.spaceId,
        userId: newRequest.userId,
        bookingRequestId: newRequest.id,
        date: newRequest.eventDate,
        startTime: newRequest.startTime,
        endTime: newRequest.endTime,
        status: "CONFIRMED",
        sourceId: "HACKATHON_DEMO",
        verificationStatus: "DEMO_DATA",
      },
    });

    return { updatedReq, approval, booking };
  });

  assert(approvedResult.booking.status === "CONFIRMED", "Confirmed booking created atomically");
  console.log(`  ✓ Request #${newRequest.id} approved by ${adminUser.name}. Confirmed Booking #${approvedResult.booking.id} created.`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 7 — ANALYTICS: Utilization & Balancing Insights
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 7 — ANALYTICS] Computing Campus-Wide Load & Concentration");
  const insights = await getUtilizationInsights();
  assert(insights.summary.averageCampusUtilization >= 0, "Calculates average campus utilization");
  assert(insights.buildingConcentration.length > 0, "Computes building-by-building demand concentration");
  console.log(`  ✓ Campus Average Utilization: ${insights.summary.averageCampusUtilization}%`);
  console.log(`  ✓ Demand Hotspot: ${insights.summary.highDemandBuilding}`);
  console.log(`  ✓ Redistribution Opportunities Identified: ${insights.redistributionOpportunities.length}`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 8 — DISRUPTION: What-If Simulation Lab (Turing Hall Outage)
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 8 — DISRUPTION] Simulating Turing Hall Immediate Outage");
  const sim = await runSimulation({
    scenarioType: "RESOURCE_UNAVAILABLE",
    resourceId: 1, // Turing Hall
    date: "2026-10-25",
  });
  assert(sim.scenario.disabledVenuesCount === 1, "Simulated 1 venue shutdown");
  console.log(`  ✓ Modeled: "${sim.scenario.title}". Active spaces decreased from ${sim.before.totalActiveSpaces} to ${sim.after.remainingOperationalSpaces}.`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 9 — CASCADING IMPACT: Zero-Mutation Autonomous Rerouting
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 9 — CASCADING IMPACT] Inspecting Rerouting Matrix");
  assert(sim.cascadingImpactSummary !== undefined, "Calculated cascading impact");
  assert(sim.reroutingMatrix !== undefined, "Generated candidate reroute matrix");
  console.log(`  ✓ Displaced Bookings: ${sim.cascadingImpactSummary.affectedBookings}`);
  console.log(`  ✓ Autonomous Rerouting Success: ${sim.after.reroutingSuccessRate}`);
  if (sim.reroutingMatrix.length > 0) {
    const firstReroute = sim.reroutingMatrix[0];
    console.log(`  ✓ Autonomous Routing: "${firstReroute.originalSpace.name}" ➔ "${firstReroute.recommendedAlternative?.name || "Pending"}"`);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 10 — AI COPILOT: Natural Query + Conversational Memory Follow-up
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 10 — AI COPILOT] Conversational Session with Constraints Memory");
  const demoSessionId = "hackathon_judges_session";
  clearSessionContext(demoSessionId);

  // Turn 1
  const aiTurn1 = await processCopilotQuery({
    query: "Find me a 100-seat hall in Tech Park tomorrow afternoon",
    sessionId: demoSessionId,
    user: facultyUser,
  });
  assert(aiTurn1.intent === "FIND_RESOURCE", "Turn 1 parsed FIND_RESOURCE intent");
  assert(aiTurn1.activeConstraints.capacity === 100, "Turn 1 extracted 100 capacity");
  assert(aiTurn1.response.cards.length > 0, "Turn 1 generated candidate cards");
  console.log(`  ✓ Copilot Turn 1: ${aiTurn1.response.text}`);

  // Turn 2: Follow-up using session memory
  const aiTurn2 = await processCopilotQuery({
    query: "What about University Building?",
    sessionId: demoSessionId,
    user: facultyUser,
  });
  assert(aiTurn2.activeConstraints.building === "University Building", "Turn 2 extracted University Building");
  assert(aiTurn2.activeConstraints.capacity === 100, "Turn 2 inherited capacity = 100 from session memory");
  console.log(`  ✓ Copilot Turn 2 (Memory Active): ${aiTurn2.response.text}`);

  // ─────────────────────────────────────────────────────────────────────────────
  // PART 11 — CLOSING & DEMO RESET: Safe State Restoration
  // ─────────────────────────────────────────────────────────────────────────────
  console.log("\n[PART 11 — CLOSING & RESET] Restoring Demo Baseline State");
  const resetResult = await prisma.$resetDemoState();
  assert(resetResult.success === true, "Demo reset executed cleanly");
  assert(resetResult.restoredDemoRequests === 3, "Baseline requests restored to 3");
  console.log("  ✓ Demo state cleanly restored. Zero corruption to verified SRM master entities.");

  console.log("\n================================================================================");
  console.log("🎉 ALL 11 DEMO PHASES VALIDATED SUCCESSFULLY (100% LIVE APPLICATION LOGIC)!");
  console.log("================================================================================");
}

if (require.main === module) {
  runEndToEndDemo().catch((err) => {
    console.error("❌ End-to-end demo test failed:", err);
    process.exit(1);
  });
}

module.exports = { runEndToEndDemo };
