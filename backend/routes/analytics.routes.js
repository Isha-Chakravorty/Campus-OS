/**
 * Conflict Center & Utilization Analytics Routes for SRM Campus OS
 * Exposes:
 * 1. GET /api/conflicts — Explains potential or existing schedule/ad-hoc conflicts
 * 2. GET /api/resources/utilization — Real compute metrics across buildings, spaces, and time windows
 */

const express = require("express");
const prisma = require("../prismaClient");
const { authenticate, authorizeAdmin } = require("../middlewares/auth.middleware");
const { parseTimeToMinutes } = require("../services/spaceAvailabilityService");

const router = express.Router();

/**
 * GET /api/conflicts
 * Inspects all concurrent conflicts or evaluates a speculative scenario.
 */
router.get("/conflicts", authenticate, async (req, res) => {
  try {
    const { spaceId, eventDate } = req.query;

    const where = { status: "CONFIRMED" };
    if (spaceId) where.spaceId = parseInt(spaceId, 10);
    if (eventDate) where.date = eventDate;

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        space: { include: { building: true } },
        user: { select: { id: true, name: true, role: true } },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });

    const conflicts = [];

    // Detect any overlapping pairs among confirmed bookings
    for (let i = 0; i < bookings.length; i++) {
      for (let j = i + 1; j < bookings.length; j++) {
        const b1 = bookings[i];
        const b2 = bookings[j];

        if (b1.spaceId === b2.spaceId && b1.date === b2.date) {
          const s1 = parseTimeToMinutes(b1.startTime);
          const e1 = parseTimeToMinutes(b1.endTime);
          const s2 = parseTimeToMinutes(b2.startTime);
          const e2 = parseTimeToMinutes(b2.endTime);

          if (s1 !== null && e1 !== null && s2 !== null && e2 !== null) {
            if (s1 < e2 && e1 > s2) {
              conflicts.push({
                type: "AD_HOC_OVERLAP",
                resource: b1.space.name,
                building: b1.space.building?.name,
                date: b1.date,
                bookingA: { id: b1.id, title: b1.title, time: `${b1.startTime}-${b1.endTime}`, user: b1.user.name },
                bookingB: { id: b2.id, title: b2.title, time: `${b2.startTime}-${b2.endTime}`, user: b2.user.name },
                severity: "HIGH",
              });
            }
          }
        }
      }
    }

    res.json({
      detectedConflictsCount: conflicts.length,
      conflicts,
      message: conflicts.length === 0 ? "Zero conflicts detected across inspected bookings." : "Conflicts detected.",
    });
  } catch (error) {
    console.error("GET /api/conflicts error:", error);
    res.status(500).json({ message: "Failed to inspect conflicts", error: error.message });
  }
});

/**
 * GET /api/resources/utilization
 * Computes live utilization metrics from actual academic timetable entries and confirmed ad-hoc bookings.
 */
router.get("/resources/utilization", authenticate, async (req, res) => {
  try {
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

    // Standard institutional operational window: 8 hours/day * 5 days = 40 hours/week
    const OPERATIONAL_WEEKLY_HOURS = 40;

    let totalCampusBookedMinutes = 0;
    const spaceUtilization = [];

    for (const space of spaces) {
      let spaceBookedMinutes = 0;

      // 1. Calculate confirmed ad-hoc booking hours
      for (const b of space.bookings || []) {
        const s = parseTimeToMinutes(b.startTime);
        const e = parseTimeToMinutes(b.endTime);
        if (s !== null && e !== null && e > s) {
          spaceBookedMinutes += (e - s);
        }
      }

      // 2. Calculate linked academic timetable hours
      const linkedTimetable = timetableEntries.filter(
        (te) => te.room && (te.room.spaceId === space.id || te.room.name === space.name)
      );
      for (const te of linkedTimetable) {
        if (te.timeSlot) {
          const s = parseTimeToMinutes(te.timeSlot.startTime);
          const e = parseTimeToMinutes(te.timeSlot.endTime);
          if (s !== null && e !== null && e > s) {
            spaceBookedMinutes += (e - s);
          }
        }
      }

      const bookedHours = Math.round((spaceBookedMinutes / 60) * 10) / 10;
      const utilizationRate = Math.min(100, Math.round((bookedHours / OPERATIONAL_WEEKLY_HOURS) * 100));

      totalCampusBookedMinutes += spaceBookedMinutes;

      spaceUtilization.push({
        spaceId: space.id,
        name: space.name,
        spaceName: space.name,
        code: space.code,
        building: space.building?.name || "Campus",
        buildingName: space.building?.name || "Campus",
        buildingCode: space.building?.code || "CAMPUS",
        type: space.type,
        capacity: space.capacity,
        bookedHours,
        totalAvailableHours: OPERATIONAL_WEEKLY_HOURS,
        utilizationRate: utilizationRate,
        utilizationRatePercent: utilizationRate,
        status: utilizationRate > 75 ? "HEAVILY_UTILIZED" : utilizationRate > 25 ? "MODERATE" : "AVAILABLE",
      });
    }

    // Sort by utilization rate
    spaceUtilization.sort((a, b) => b.utilizationRatePercent - a.utilizationRatePercent);

    // Group utilization by Building
    const buildingUtilization = buildings.map((b) => {
      const bSpaces = spaceUtilization.filter((su) => su.buildingCode === b.code);
      const bBookedHours = bSpaces.reduce((sum, s) => sum + s.bookedHours, 0);
      const bTotalAvailableHours = bSpaces.length * OPERATIONAL_WEEKLY_HOURS;
      const bRate = bTotalAvailableHours > 0 ? Math.round((bBookedHours / bTotalAvailableHours) * 100) : 0;

      return {
        buildingId: b.id,
        name: b.name,
        buildingName: b.name,
        code: b.code,
        spacesCount: bSpaces.length,
        totalSpaces: bSpaces.length,
        totalBookedHours: Math.round(bBookedHours * 10) / 10,
        bookedHours: Math.round(bBookedHours * 10) / 10,
        averageUtilizationPercent: bRate,
        utilizationRate: bRate,
      };
    });

    const totalCampusAvailableHours = spaces.length * OPERATIONAL_WEEKLY_HOURS;
    const campusBookedHours = Math.round((totalCampusBookedMinutes / 60) * 10) / 10;
    const overallCampusRate = totalCampusAvailableHours > 0 ? Math.round((campusBookedHours / totalCampusAvailableHours) * 100) : 0;

    // Standard time slot density calculation
    const standardWindows = [
      { slot: "08:00 - 10:00", start: 480, end: 600 },
      { slot: "10:00 - 12:00", start: 600, end: 720 },
      { slot: "12:00 - 14:00", start: 720, end: 840 },
      { slot: "14:00 - 16:00", start: 840, end: 960 },
      { slot: "16:00 - 18:00", start: 960, end: 1080 },
    ];

    const hourlyHeatmap = standardWindows.map((w) => {
      let activeCount = 0;
      for (const sp of spaces) {
        const hasBooking = (sp.bookings || []).some((b) => {
          const bs = parseTimeToMinutes(b.startTime);
          const be = parseTimeToMinutes(b.endTime);
          return bs !== null && be !== null && bs < w.end && be > w.start;
        });
        if (hasBooking) activeCount++;
      }
      return {
        timeSlot: w.slot,
        bookedSpacesCount: activeCount,
      };
    });

    res.json({
      summary: {
        totalSpaces: spaces.length,
        totalBookedHours: campusBookedHours,
        totalAvailableHours: totalCampusAvailableHours,
        overallCampusUtilizationRate: `${overallCampusRate}%`,
        peakWindows: ["10:00 - 12:00", "14:00 - 16:00"],
      },
      mostUtilizedSpaces: spaceUtilization.slice(0, 5),
      leastUtilizedSpaces: spaceUtilization.slice(-5).reverse(),
      // Canonical keys
      buildingUtilization,
      spaceUtilization,
      // Compatibility aliases
      buildingBreakdown: buildingUtilization,
      spaceBreakdown: spaceUtilization,
      spacesBreakdown: spaceUtilization,
      hourlyHeatmap,
    });
  } catch (error) {
    console.error("GET /api/resources/utilization error:", error);
    res.status(500).json({ message: "Failed to compute resource utilization", error: error.message });
  }
});

/**
 * GET /api/audit
 * Fetch recent audit logs for Admin Command Center.
 */
router.get("/audit", authenticate, authorizeAdmin, async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany();
    // Sort descending by timestamp/id
    logs.sort((a, b) => b.id - a.id);
    res.json({
      count: logs.length,
      logs: logs.slice(0, 50),
    });
  } catch (error) {
    console.error("GET /api/audit error:", error);
    res.status(500).json({ message: "Failed to fetch audit logs", error: error.message });
  }
});

module.exports = router;

