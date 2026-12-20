/**
 * Campus Simulation Engine for SRM Campus OS
 * Evaluates hypothetical "What-If" scenarios, venue closures, and cascading disruptions.
 * STRICT SAFETY RULE: NEVER writes or mutates production database tables. All calculations are executed in-memory.
 */

const prisma = require("../../prismaClient");
const { parseTimeToMinutes, checkTimeOverlap } = require("../spaceAvailabilityService");
const { scoreCandidateResource } = require("./allocationOptimizationService");

/**
 * Executes a What-If campus simulation without mutating database state.
 */
async function runSimulation({
  scenarioType = "RESOURCE_UNAVAILABLE",
  resourceId = null,
  buildingName = null,
  date = "2026-10-25",
  startTime = "08:00",
  endTime = "18:00",
  scenarios = [], // Optional array of multiple simultaneous scenario objects
}) {
  // 1. Fetch current real baseline state
  const spaces = await prisma.space.findMany({
    where: { isActive: true },
    include: { building: true, floor: true, equipments: true },
  });

  const bookings = await prisma.booking.findMany({
    where: { status: "CONFIRMED" },
    include: {
      space: { include: { building: true } },
      user: { select: { id: true, name: true, role: true, email: true } },
      equipmentAllocations: { include: { equipment: true } },
    },
  });

  // 2. Identify Disrupted Resources (In-memory)
  const disabledSpaceIds = new Set();
  let scenarioTitle = "";
  let disruptionExplanation = "";

  const activeScenarios = scenarios.length > 0 ? scenarios : [{ scenarioType, resourceId, buildingName, date, startTime, endTime }];

  for (const sc of activeScenarios) {
    if (sc.scenarioType === "RESOURCE_UNAVAILABLE" && sc.resourceId) {
      const sId = parseInt(sc.resourceId, 10);
      disabledSpaceIds.add(sId);
      const target = spaces.find((s) => s.id === sId);
      scenarioTitle = `Venue Lockdown: ${target?.name || "Target Space"}`;
      disruptionExplanation = `Hypothetical emergency shutdown of ${target?.name || "venue"} due to structural or HVAC maintenance.`;
    } else if (sc.scenarioType === "BUILDING_UNAVAILABLE" || sc.buildingName) {
      const bTarget = sc.buildingName || "Tech Park";
      const affectedInBuilding = spaces.filter(
        (s) => (s.building?.name || "").toLowerCase().includes(bTarget.toLowerCase())
      );
      for (const s of affectedInBuilding) disabledSpaceIds.add(s.id);
      scenarioTitle = `Block Outage: ${bTarget}`;
      disruptionExplanation = `Complete power grid or network failure isolating all ${affectedInBuilding.length} spaces in ${bTarget}.`;
    } else if (sc.scenarioType === "EVENT_TAKEOVER") {
      const audi = spaces.find((s) => s.capacity >= 1000 || s.name.includes("Auditorium"));
      if (audi) disabledSpaceIds.add(audi.id);
      scenarioTitle = "Institutional Mega-Fest Takeover";
      disruptionExplanation = `SRM National Symposium / Aarush Festival pre-empts ${audi?.name || "Main Auditorium"}.`;
    } else {
      // Default: disable Turing Hall if nothing else specified
      const turing = spaces.find((s) => s.name.includes("Turing"));
      if (turing) disabledSpaceIds.add(turing.id);
      scenarioTitle = "Simulated Turing Hall Maintenance";
      disruptionExplanation = "Simulated closure of Turing Hall in Tech Park.";
    }
  }

  // 3. BEFORE Snapshot: Current baseline
  const beforeState = {
    totalActiveSpaces: spaces.length,
    totalConfirmedBookings: bookings.length,
    activeConflictsCount: 0,
    operationalHealth: "NOMINAL",
  };

  // 4. SIMULATION Stage: Determine Affected Bookings
  const simStart = parseTimeToMinutes(startTime) || 0;
  const simEnd = parseTimeToMinutes(endTime) || 1439;

  const affectedBookings = [];
  const unaffectedBookings = [];

  for (const b of bookings) {
    const isTargetSpace = disabledSpaceIds.has(b.spaceId);
    const bStart = parseTimeToMinutes(b.startTime) || 0;
    const bEnd = parseTimeToMinutes(b.endTime) || 1439;
    const isOverlappingTime = checkTimeOverlap(bStart, bEnd, simStart, simEnd);

    if (isTargetSpace && (b.date === date || !date || isOverlappingTime)) {
      affectedBookings.push(b);
    } else {
      unaffectedBookings.push(b);
    }
  }

  // 5. AFTER Stage: Autonomous Rerouting Evaluation
  // Remaining active spaces not disabled
  const operationalSpaces = spaces.filter((s) => !disabledSpaceIds.has(s.id));

  let recoverableCount = 0;
  let adminReviewCount = 0;
  const reroutingMatrix = [];

  for (const affected of affectedBookings) {
    const attendees = affected.expectedAttendees || affected.space?.capacity || 40;

    // Search feasible candidate from remaining operational spaces
    const candidateSpaces = operationalSpaces.filter(
      (s) => s.capacity >= Math.round(attendees * 0.75) && s.id !== affected.spaceId
    );

    // Rank candidates using optimization scoring
    const scoredCandidates = candidateSpaces.map((space) => {
      const scoring = scoreCandidateResource({
        space,
        expectedAttendees: attendees,
        spaceType: affected.space?.type,
        preferredBuilding: affected.space?.building?.name,
        currentUtilizationRate: 20,
      });
      return { space, score: scoring.score, reasons: scoring.reasons, capacityEfficiency: scoring.capacityEfficiency };
    });

    scoredCandidates.sort((a, b) => b.score - a.score);

    const bestCandidate = scoredCandidates[0] || null;

    if (bestCandidate) {
      recoverableCount++;
      reroutingMatrix.push({
        bookingId: affected.id,
        bookingTitle: affected.title,
        originalSpace: {
          id: affected.space?.id,
          name: affected.space?.name,
          building: affected.space?.building?.name,
        },
        displacedSlot: `${affected.date} (${affected.startTime} - ${affected.endTime})`,
        recommendedAlternative: {
          id: bestCandidate.space.id,
          name: bestCandidate.space.name,
          building: bestCandidate.space.building?.name,
          capacity: bestCandidate.space.capacity,
          score: bestCandidate.score,
          capacityEfficiency: bestCandidate.capacityEfficiency.percentage,
          reasons: bestCandidate.reasons,
        },
        recoveryStatus: "RECOVERABLE_AUTOMATICALLY",
        confidence: bestCandidate.score,
      });
    } else {
      adminReviewCount++;
      reroutingMatrix.push({
        bookingId: affected.id,
        bookingTitle: affected.title,
        originalSpace: {
          id: affected.space?.id,
          name: affected.space?.name,
          building: affected.space?.building?.name,
        },
        displacedSlot: `${affected.date} (${affected.startTime} - ${affected.endTime})`,
        recommendedAlternative: null,
        recoveryStatus: "REQUIRES_ADMIN_REVIEW",
        confidence: 0,
        unresolvedReason: `No remaining active space satisfies minimum capacity requirement (${attendees} attendees).`,
      });
    }
  }

  // 6. Cascading Impact Summary
  const afterState = {
    remainingOperationalSpaces: operationalSpaces.length,
    displacedBookingsCount: affectedBookings.length,
    recoverableAutomaticallyCount: recoverableCount,
    requiringAdminReviewCount: adminReviewCount,
    reroutingSuccessRate: affectedBookings.length > 0
      ? `${Math.round((recoverableCount / affectedBookings.length) * 100)}%`
      : "100%",
  };

  return {
    scenario: {
      title: scenarioTitle,
      type: scenarioType,
      explanation: disruptionExplanation,
      disabledVenuesCount: disabledSpaceIds.size,
      targetDate: date,
      timeWindow: `${startTime} - ${endTime}`,
    },
    before: beforeState,
    simulation: {
      affectedBookingsCount: affectedBookings.length,
      affectedBookings: affectedBookings.map((b) => ({
        id: b.id,
        title: b.title,
        venue: b.space?.name,
        building: b.space?.building?.name,
        time: `${b.date} ${b.startTime}-${b.endTime}`,
        attendees: b.expectedAttendees,
      })),
      newConflictsIntroduced: affectedBookings.length,
    },
    after: afterState,
    cascadingImpactSummary: {
      affectedBookings: affectedBookings.length,
      newConflicts: affectedBookings.length,
      alternativeResourcesFound: operationalSpaces.length,
      bookingsRecoverableAutomatically: recoverableCount,
      bookingsRequiringAdminReview: adminReviewCount,
    },
    reroutingMatrix,
    isProductionSafe: true, // Proof that zero DB records were modified
  };
}

module.exports = {
  runSimulation,
};
