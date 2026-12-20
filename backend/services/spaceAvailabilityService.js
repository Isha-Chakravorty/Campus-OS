/**
 * Unified Space Availability & Conflict Engine for SRM Campus OS
 * Evaluates:
 * 1. Space existence and active state
 * 2. Capacity sufficiency
 * 3. Time window validity (ISO normalization & bounds checking)
 * 4. Academic Timetable conflicts (synchronizes timetable with ad-hoc bookings)
 * 5. Ad-hoc Confirmed Booking conflicts (time-overlap formula: Existing.start < Requested.end && Existing.end > Requested.start)
 * 6. Facility requirements matching
 * 7. Concurrent equipment inventory availability
 * 8. Ranking and recommendation of alternative spaces upon conflict
 */

const prisma = require("../prismaClient");

const DAY_MAP = {
  0: "SUN",
  1: "MON",
  2: "TUE",
  3: "WED",
  4: "THU",
  5: "FRI",
  6: "SAT",
};

/**
 * Normalizes time string "HH:MM" into minutes from midnight (0 to 1439).
 */
function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return null;
  const parts = timeStr.trim().split(":");
  if (parts.length < 2) return null;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Checks whether two time windows overlap on the same day.
 * Formula: Existing.start < Requested.end && Existing.end > Requested.start
 */
function checkTimeOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

/**
 * Derives day-of-week enum from "YYYY-MM-DD"
 */
function getDayFromDate(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return null;
  return DAY_MAP[d.getDay()];
}

/**
 * Core Space Availability Check
 */
async function checkSpaceAvailability({
  spaceId,
  eventDate,
  startTime,
  endTime,
  expectedAttendees = 0,
  requiredFacilities = [],
  equipmentRequests = [], // [{ equipmentId, quantity }]
  excludeBookingId = null,
}) {
  const reqStart = parseTimeToMinutes(startTime);
  const reqEnd = parseTimeToMinutes(endTime);

  if (reqStart === null || reqEnd === null || reqStart >= reqEnd) {
    return {
      available: false,
      reason: "Time range invalid: startTime must be earlier than endTime.",
      code: "INVALID_TIME_RANGE",
    };
  }

  // 1. Space Existence & Active Status
  const space = await prisma.space.findUnique({
    where: { id: parseInt(spaceId) },
    include: {
      building: true,
      equipments: true,
      room: true,
    },
  });

  if (!space) {
    return {
      available: false,
      reason: `Space with ID ${spaceId} not found.`,
      code: "SPACE_NOT_FOUND",
    };
  }

  if (!space.isActive) {
    return {
      available: false,
      reason: `Space "${space.name}" is currently inactive or under maintenance.`,
      code: "SPACE_INACTIVE",
    };
  }

  // 2. Capacity Check
  if (expectedAttendees > 0 && expectedAttendees > space.capacity) {
    return {
      available: false,
      reason: `Capacity insufficient: Requested for ${expectedAttendees} attendees, but venue capacity is ${space.capacity}.`,
      code: "CAPACITY_INSUFFICIENT",
      space,
    };
  }

  // 3. Facility Requirements
  if (requiredFacilities && requiredFacilities.length > 0) {
    const facilitiesList = (space.facilities || "")
      .toUpperCase()
      .split(",")
      .map((f) => f.trim());

    for (const reqFac of requiredFacilities) {
      const normalizedReq = reqFac.toUpperCase().trim();
      const hasFac = facilitiesList.some((f) => f.includes(normalizedReq));
      if (!hasFac) {
        return {
          available: false,
          reason: `Required facility "${reqFac}" is not available in ${space.name}.`,
          code: "FACILITY_UNAVAILABLE",
          space,
        };
      }
    }
  }

  // 4. Confirmed Ad-hoc Bookings Conflict Check
  const existingBookings = await prisma.booking.findMany({
    where: {
      spaceId: space.id,
      date: eventDate,
      status: "CONFIRMED",
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  for (const b of existingBookings) {
    if (excludeBookingId && b.id === excludeBookingId) continue;
    const bStart = parseTimeToMinutes(b.startTime);
    const bEnd = parseTimeToMinutes(b.endTime);
    if (bStart !== null && bEnd !== null) {
      if (checkTimeOverlap(bStart, bEnd, reqStart, reqEnd)) {
        return {
          available: false,
          reason: `Conflicting booking detected: "${b.title}" scheduled from ${b.startTime} to ${b.endTime}.`,
          code: "BOOKING_CONFLICT",
          conflictingBooking: b,
          space,
        };
      }
    }
  }

  // 5. Academic Timetable Conflict Check (Cross-engine integration)
  const dayEnum = getDayFromDate(eventDate);
  if (dayEnum) {
    // Check if the space is mapped to an academic Room
    const linkedRoom = await prisma.room.findFirst({
      where: {
        OR: [{ spaceId: space.id }, { name: space.name }],
      },
    });

    if (linkedRoom) {
      const timetableEntries = await prisma.timetableEntry.findMany({
        where: { roomId: linkedRoom.id },
        include: {
          timeSlot: true,
          course: true,
          batch: { include: { department: true } },
          faculty: true,
        },
      });

      for (const entry of timetableEntries) {
        if (entry.timeSlot && entry.timeSlot.day === dayEnum) {
          const tStart = parseTimeToMinutes(entry.timeSlot.startTime);
          const tEnd = parseTimeToMinutes(entry.timeSlot.endTime);
          if (tStart !== null && tEnd !== null) {
            if (checkTimeOverlap(tStart, tEnd, reqStart, reqEnd)) {
              return {
                available: false,
                reason: `Academic timetable conflict: Scheduled class "${entry.course?.name || "Lecture"}" (${entry.batch?.department?.code} Sem ${entry.batch?.semester}) from ${entry.timeSlot.startTime} to ${entry.timeSlot.endTime}.`,
                code: "TIMETABLE_CONFLICT",
                conflictingTimetable: entry,
                space,
              };
            }
          }
        }
      }
    }
  }

  // 6. Equipment Concurrent Availability Check
  if (equipmentRequests && equipmentRequests.length > 0) {
    for (const eqReq of equipmentRequests) {
      const eqId = parseInt(eqReq.equipmentId);
      const requestedQty = parseInt(eqReq.quantity) || 1;

      const equipment = await prisma.equipment.findUnique({
        where: { id: eqId },
      });

      if (!equipment) {
        return {
          available: false,
          reason: `Equipment with ID ${eqId} not found.`,
          code: "EQUIPMENT_NOT_FOUND",
        };
      }

      if (equipment.status !== "OPERATIONAL") {
        return {
          available: false,
          reason: `Equipment "${equipment.name}" is currently marked as ${equipment.status}.`,
          code: "EQUIPMENT_UNAVAILABLE",
        };
      }

      // Calculate total allocated quantity across overlapping confirmed bookings
      const concurrentBookings = await prisma.booking.findMany({
        where: {
          date: eventDate,
          status: "CONFIRMED",
        },
        include: {
          equipmentAllocations: true,
        },
      });

      let allocatedQty = 0;
      for (const cb of concurrentBookings) {
        if (excludeBookingId && cb.id === excludeBookingId) continue;
        const cbStart = parseTimeToMinutes(cb.startTime);
        const cbEnd = parseTimeToMinutes(cb.endTime);
        if (cbStart !== null && cbEnd !== null && checkTimeOverlap(cbStart, cbEnd, reqStart, reqEnd)) {
          for (const ea of cb.equipmentAllocations || []) {
            if (ea.equipmentId === eqId) {
              allocatedQty += ea.quantity;
            }
          }
        }
      }

      const availableQty = equipment.quantity - allocatedQty;
      if (requestedQty > availableQty) {
        return {
          available: false,
          reason: `Equipment shortage for "${equipment.name}": Requested ${requestedQty}, but only ${availableQty} available during this time window (${allocatedQty} of ${equipment.quantity} already allocated).`,
          code: "EQUIPMENT_SHORTAGE",
          equipment,
          availableQty,
        };
      }
    }
  }

  return {
    available: true,
    space,
    message: "Resource is available for the requested time window.",
  };
}

/**
 * Recommends ranked alternative spaces when a booking fails.
 */
async function findAlternativeSpaces({
  preferredSpaceId,
  eventDate,
  startTime,
  endTime,
  expectedAttendees = 0,
  requiredFacilities = [],
}) {
  const preferred = preferredSpaceId
    ? await prisma.space.findUnique({
        where: { id: parseInt(preferredSpaceId) },
        include: { building: true },
      })
    : null;

  const allSpaces = await prisma.space.findMany({
    where: { isActive: true },
    include: { building: true, equipments: true },
  });

  const candidates = [];

  for (const space of allSpaces) {
    if (preferred && space.id === preferred.id) continue;

    // Check availability
    const availCheck = await checkSpaceAvailability({
      spaceId: space.id,
      eventDate,
      startTime,
      endTime,
      expectedAttendees,
      requiredFacilities,
    });

    if (availCheck.available) {
      // Calculate Ranking Score (Lower is better)
      let score = 0;

      // Capacity fit: Penalize waste of large auditoriums for small groups
      const excessCapacity = space.capacity - expectedAttendees;
      score += excessCapacity > 0 ? excessCapacity * 0.1 : 0;

      // Same building bonus: Subtract penalty if in the same building
      if (preferred && space.buildingId === preferred.buildingId) {
        score -= 20;
      }

      // Same space type bonus
      if (preferred && space.type === preferred.type) {
        score -= 10;
      }

      candidates.push({
        space,
        score,
        excessCapacity,
        sameBuilding: preferred ? space.buildingId === preferred.buildingId : false,
      });
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates.slice(0, 5).map((c) => c.space);
}

module.exports = {
  checkSpaceAvailability,
  findAlternativeSpaces,
  parseTimeToMinutes,
  checkTimeOverlap,
  getDayFromDate,
};
