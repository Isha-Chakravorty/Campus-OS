/**
 * Utilization Insight Service for SRM Campus OS
 * Generates explainable analytical insights, demand concentration patterns,
 * capacity inefficiencies, and redistribution opportunities from actual institutional schedules.
 */

const prisma = require("../../prismaClient");
const { parseTimeToMinutes } = require("../spaceAvailabilityService");

/**
 * Computes deep utilization analytics & optimization insights across campus.
 */
async function getUtilizationInsights() {
  const spaces = await prisma.space.findMany({
    include: {
      building: true,
      bookings: { where: { status: "CONFIRMED" } },
    },
  });

  const timetableEntries = await prisma.timetableEntry.findMany({
    include: { room: true, timeSlot: true, course: true },
  });

  const buildings = await prisma.building.findMany();

  const OPERATIONAL_WEEKLY_HOURS = 40; // 8h/day * 5 days

  // 1. Analyze Space Load & Capacity Inefficiency
  const spaceAnalytics = [];
  const capacityInefficiencies = [];

  for (const space of spaces) {
    let bookedMinutes = 0;

    // Sum ad-hoc bookings
    for (const b of space.bookings || []) {
      const s = parseTimeToMinutes(b.startTime);
      const e = parseTimeToMinutes(b.endTime);
      if (s !== null && e !== null && e > s) {
        bookedMinutes += e - s;

        // Check capacity efficiency: if expected attendees < 30% of room capacity
        const attendees = b.expectedAttendees || 0;
        if (attendees > 0 && space.capacity > 0) {
          const ratio = attendees / space.capacity;
          if (ratio < 0.30) {
            capacityInefficiencies.push({
              bookingId: b.id,
              bookingTitle: b.title,
              spaceName: space.name,
              buildingName: space.building?.name,
              spaceCapacity: space.capacity,
              attendees,
              fillRate: `${Math.round(ratio * 100)}%`,
              wastedSeats: space.capacity - attendees,
            });
          }
        }
      }
    }

    // Sum linked timetable classes
    const linkedRoom = await prisma.room.findFirst({
      where: { OR: [{ spaceId: space.id }, { name: space.name }] },
    });

    if (linkedRoom) {
      const classEntries = timetableEntries.filter((t) => t.roomId === linkedRoom.id);
      for (const entry of classEntries) {
        if (entry.timeSlot) {
          const s = parseTimeToMinutes(entry.timeSlot.startTime);
          const e = parseTimeToMinutes(entry.timeSlot.endTime);
          if (s !== null && e !== null && e > s) {
            bookedMinutes += e - s;
          }
        }
      }
    }

    const bookedHours = Number((bookedMinutes / 60).toFixed(1));
    const utilizationRate = Number(
      Math.min(100, Math.round((bookedHours / OPERATIONAL_WEEKLY_HOURS) * 100))
    );

    spaceAnalytics.push({
      spaceId: space.id,
      name: space.name,
      building: space.building?.name || "Main Campus",
      capacity: space.capacity,
      type: space.type,
      bookedHours,
      utilizationRate,
    });
  }

  // 2. Identify Heavily Utilized & Underutilized Spaces
  const heavilyUtilized = spaceAnalytics
    .filter((s) => s.utilizationRate >= 40)
    .sort((a, b) => b.utilizationRate - a.utilizationRate);

  const underutilized = spaceAnalytics
    .filter((s) => s.utilizationRate < 20)
    .sort((a, b) => a.utilizationRate - b.utilizationRate);

  // 3. Demand Concentration by Building
  const buildingLoadMap = {};
  for (const b of buildings) {
    buildingLoadMap[b.name] = { totalHours: 0, spaceCount: 0 };
  }

  for (const s of spaceAnalytics) {
    if (!buildingLoadMap[s.building]) {
      buildingLoadMap[s.building] = { totalHours: 0, spaceCount: 0 };
    }
    buildingLoadMap[s.building].totalHours += s.bookedHours;
    buildingLoadMap[s.building].spaceCount += 1;
  }

  const buildingConcentration = Object.keys(buildingLoadMap).map((bName) => {
    const data = buildingLoadMap[bName];
    const avgLoad =
      data.spaceCount > 0
        ? Math.round((data.totalHours / (data.spaceCount * OPERATIONAL_WEEKLY_HOURS)) * 100)
        : 0;
    return {
      building: bName,
      totalBookedHours: Number(data.totalHours.toFixed(1)),
      spaceCount: data.spaceCount,
      averageLoadPercentage: avgLoad,
    };
  }).sort((a, b) => b.totalBookedHours - a.totalBookedHours);

  // 4. Redistribution Opportunities (Concrete recommendations)
  const redistributionOpportunities = [];
  if (capacityInefficiencies.length > 0) {
    for (const ineff of capacityInefficiencies.slice(0, 3)) {
      redistributionOpportunities.push({
        opportunity: `Downscale booking "${ineff.bookingTitle}" in ${ineff.spaceName}`,
        reason: `${ineff.attendees} attendees occupy a ${ineff.spaceCapacity}-seat venue (${ineff.wastedSeats} seats unutilized).`,
        recommendation: "Reallocate this event to a standard 50-60 seat smart classroom to free up premier venues.",
      });
    }
  }

  if (underutilized.length > 0 && heavilyUtilized.length > 0) {
    redistributionOpportunities.push({
      opportunity: "Cross-block load balancing",
      reason: `Concentrated demand observed in ${buildingConcentration[0]?.building || "Tech Park"} while spaces in ${underutilized[0]?.building || "adjacent blocks"} exhibit low utilization (${underutilized[0]?.utilizationRate}%).`,
      recommendation: "Shift non-specialized seminar requests to underutilized halls to prevent block bottlenecks.",
    });
  }

  return {
    heavilyUtilizedSpaces: heavilyUtilized.slice(0, 5),
    underutilizedSpaces: underutilized.slice(0, 5),
    buildingConcentration,
    capacityInefficiencies: capacityInefficiencies.slice(0, 5),
    redistributionOpportunities,
    summary: {
      totalMonitoredSpaces: spaces.length,
      averageCampusUtilization: Math.round(
        spaceAnalytics.reduce((acc, s) => acc + s.utilizationRate, 0) / (spaces.length || 1)
      ),
      highDemandBuilding: buildingConcentration[0]?.building || "Tech Park",
      wastedCapacityIncidentsCount: capacityInefficiencies.length,
    },
  };
}

module.exports = {
  getUtilizationInsights,
};
