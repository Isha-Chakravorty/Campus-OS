/**
 * Conflict Resolution Service for SRM Campus OS
 * Detects conflicts, isolates the root cause, and generates explainable alternative resolutions.
 */

const { checkSpaceAvailability } = require("../spaceAvailabilityService");
const { getResourceRecommendations } = require("./resourceRecommendationService");
const prisma = require("../../prismaClient");

/**
 * Evaluates an allocation request, isolates any collisions, and generates ranked alternative resolutions.
 */
async function resolveConflict({
  spaceId,
  eventDate,
  startTime,
  endTime,
  expectedAttendees = 0,
  requiredFacilities = [],
  requiredEquipment = [],
}) {
  const sId = parseInt(spaceId, 10);
  const attendees = parseInt(expectedAttendees, 10) || 0;

  // 1. Fetch space details
  const targetSpace = await prisma.space.findUnique({
    where: { id: sId },
    include: { building: true, floor: true },
  });

  if (!targetSpace) {
    return {
      hasConflict: true,
      conflictType: "SPACE_NOT_FOUND",
      cause: `Target space with ID ${sId} does not exist in the campus registry.`,
      affectedResource: null,
      alternatives: [],
      actionableAdvice: "Verify space ID from the Resource Explorer.",
    };
  }

  // 2. Perform availability check
  const check = await checkSpaceAvailability({
    spaceId: sId,
    eventDate,
    startTime,
    endTime,
    expectedAttendees: attendees,
    requiredFacilities,
    equipmentRequests: requiredEquipment,
  });

  if (check.available) {
    return {
      hasConflict: false,
      conflictType: null,
      cause: null,
      affectedResource: {
        id: targetSpace.id,
        name: targetSpace.name,
        building: targetSpace.building?.name,
        capacity: targetSpace.capacity,
      },
      message: `No conflict detected for "${targetSpace.name}" on ${eventDate} (${startTime} - ${endTime}). Resource is fully clear for allocation.`,
      alternatives: [],
      actionableAdvice: "Proceed to submit booking request.",
    };
  }

  // 3. Extract Root Cause & Conflicting Allocation
  let conflictingAllocation = null;
  if (check.conflictingBooking) {
    conflictingAllocation = {
      type: "AD_HOC_BOOKING",
      id: check.conflictingBooking.id,
      title: check.conflictingBooking.title,
      timeSlot: `${check.conflictingBooking.startTime} - ${check.conflictingBooking.endTime}`,
      user: check.conflictingBooking.user?.name || "Campus Member",
    };
  } else if (check.conflictingTimetable) {
    conflictingAllocation = {
      type: "ACADEMIC_TIMETABLE",
      course: check.conflictingTimetable.course?.name || "Academic Lecture",
      batch: `${check.conflictingTimetable.batch?.department?.code || "SRM"} Sem ${check.conflictingTimetable.batch?.semester || ""}`,
      timeSlot: `${check.conflictingTimetable.timeSlot?.startTime} - ${check.conflictingTimetable.timeSlot?.endTime}`,
    };
  }

  // 4. Search Feasible Alternative Spaces
  const recs = await getResourceRecommendations({
    eventDate,
    startTime,
    endTime,
    expectedAttendees: attendees,
    spaceType: targetSpace.type,
    requiredFacilities,
    requiredEquipment,
    preferredBuilding: targetSpace.building?.name,
    limit: 4,
  });

  // Filter out the requested space if it happened to appear
  const filteredAlternatives = recs.candidates.filter((c) => c.resource.id !== sId);

  // 5. Construct Actionable Advice
  let advice = "";
  if (check.code === "CAPACITY_INSUFFICIENT") {
    advice = `Requested attendees (${attendees}) exceed venue capacity (${targetSpace.capacity}). Reassign to a larger hall such as ${filteredAlternatives[0]?.resource?.name || "an alternative venue"}.`;
  } else if (check.code === "TIMETABLE_CONFLICT") {
    advice = `Academic classes hold institutional priority over ad-hoc requests. Re-route the reservation to ${filteredAlternatives[0]?.resource?.name || "an available room"} or choose an operational slot after 16:30.`;
  } else if (check.code === "BOOKING_CONFLICT") {
    advice = `Another confirmed reservation occupies the space. Select recommended alternative "${filteredAlternatives[0]?.resource?.name || "an alternative"}" or shift slot timing.`;
  } else if (check.code === "EQUIPMENT_SHORTAGE") {
    advice = "Selected equipment is committed to concurrent sessions. Request alternative mobile inventory or book without asset allocation.";
  } else {
    advice = check.reason;
  }

  return {
    hasConflict: true,
    conflictType: check.code || "ALLOCATION_CONFLICT",
    cause: check.reason,
    affectedResource: {
      id: targetSpace.id,
      name: targetSpace.name,
      building: targetSpace.building?.name,
      capacity: targetSpace.capacity,
      type: targetSpace.type,
    },
    conflictingAllocation,
    alternatives: filteredAlternatives,
    actionableAdvice: advice,
  };
}

module.exports = {
  resolveConflict,
};
