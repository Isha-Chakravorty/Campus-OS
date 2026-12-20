/**
 * Resource Recommendation Engine for SRM Campus OS
 * Upgrades alternative-resource logic into a comprehensive, multi-criteria recommendation pipeline.
 * Evaluates hard constraints, scores soft criteria, and returns transparent explanations.
 */

const prisma = require("../../prismaClient");
const { checkSpaceAvailability } = require("../spaceAvailabilityService");
const { scoreCandidateResource, SCORING_WEIGHTS } = require("./allocationOptimizationService");

/**
 * Recommends optimal spaces for a requested schedule slot and constraints.
 */
async function getResourceRecommendations({
  eventDate,
  startTime,
  endTime,
  expectedAttendees = 0,
  spaceType = null,
  requiredFacilities = [],
  requiredEquipment = [],
  preferredBuilding = null,
  limit = 5,
}) {
  const attendees = parseInt(expectedAttendees, 10) || 0;

  // 1. Retrieve all active spaces in a single batch query
  const allSpaces = await prisma.space.findMany({
    where: { isActive: true },
    include: {
      building: true,
      floor: true,
      equipments: true,
    },
  });

  // 2. Fetch all confirmed bookings on the target date to calculate utilization context
  const dateBookings = await prisma.booking.findMany({
    where: { date: eventDate, status: "CONFIRMED" },
  });

  const spaceBookingCounts = {};
  for (const b of dateBookings) {
    spaceBookingCounts[b.spaceId] = (spaceBookingCounts[b.spaceId] || 0) + 1;
  }

  const evaluatedCandidates = [];
  const rejectedCandidates = [];

  // 3. Process spaces through hard constraints & scoring
  for (const space of allSpaces) {
    // Check hard availability
    const availCheck = await checkSpaceAvailability({
      spaceId: space.id,
      eventDate,
      startTime,
      endTime,
      expectedAttendees: attendees,
      requiredFacilities,
      equipmentRequests: requiredEquipment,
    });

    if (availCheck.available) {
      // Approximate daily operational utilization (assuming 4 slots per day)
      const bookingCount = spaceBookingCounts[space.id] || 0;
      const currentUtilizationRate = Math.min(100, Math.round((bookingCount / 4) * 100));

      const scoringResult = scoreCandidateResource({
        space,
        expectedAttendees: attendees,
        spaceType,
        requiredFacilities,
        requiredEquipment,
        preferredBuilding,
        currentUtilizationRate,
      });

      evaluatedCandidates.push({
        resource: {
          id: space.id,
          name: space.name,
          code: space.code,
          type: space.type,
          capacity: space.capacity,
          isLab: space.isLab,
          facilities: space.facilities,
          building: space.building ? { id: space.building.id, name: space.building.name, code: space.building.code } : null,
          floor: space.floor ? { number: space.floor.number, name: space.floor.name } : null,
          provenanceStatus: space.provenanceStatus,
        },
        score: scoringResult.score,
        decision: scoringResult.decision,
        reasons: scoringResult.reasons,
        factorScores: scoringResult.factorScores,
        capacityEfficiency: scoringResult.capacityEfficiency,
        conflictStatus: "CLEAR",
      });
    } else {
      rejectedCandidates.push({
        resourceId: space.id,
        name: space.name,
        reason: availCheck.reason,
        code: availCheck.code,
      });
    }
  }

  // 4. Rank candidates descending by score
  evaluatedCandidates.sort((a, b) => b.score - a.score);

  const topCandidates = evaluatedCandidates.slice(0, limit);
  const bestMatch = topCandidates.length > 0 ? topCandidates[0] : null;

  let explanationSummary = "";
  if (bestMatch) {
    explanationSummary = `Selected "${bestMatch.resource.name}" as Best Match with ${bestMatch.score}% optimization score because it offers ${bestMatch.capacityEfficiency.percentage} capacity fit for ${attendees} attendees, verified ${bestMatch.resource.building?.name || "campus"} location, and zero timetable or reservation collisions.`;
  } else {
    explanationSummary = `No feasible resources met all hard constraints for ${eventDate} (${startTime} - ${endTime}). ${rejectedCandidates.length} spaces were evaluated and ruled out due to schedule conflicts or capacity limits.`;
  }

  return {
    bestMatch,
    candidates: topCandidates,
    totalFeasibleFound: evaluatedCandidates.length,
    totalRejected: rejectedCandidates.length,
    weightsApplied: SCORING_WEIGHTS,
    explanationSummary,
    rejectionsSample: rejectedCandidates.slice(0, 3),
  };
}

module.exports = {
  getResourceRecommendations,
};
