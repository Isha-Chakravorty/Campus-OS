/**
 * Space & Resource Discovery Routes for SRM Campus OS
 * Supports filtering by building, floor, type, capacity, lab status, facilities, and active state.
 */

const express = require("express");
const prisma = require("../prismaClient");
const { authenticate } = require("../middlewares/auth.middleware");
const { checkSpaceAvailability, findAlternativeSpaces } = require("../services/spaceAvailabilityService");

const router = express.Router();

/**
 * GET /api/spaces
 * Browse and filter all verified campus spaces and venues.
 */
router.get("/spaces", async (req, res) => {
  try {
    const {
      building,
      buildingCode,
      floor,
      type,
      minCapacity,
      maxCapacity,
      isLab,
      facility,
      availabilityMode,
      activeOnly,
    } = req.query;

    const where = {};

    if (activeOnly !== "false") {
      where.isActive = true;
    }

    if (type) {
      where.type = type.toUpperCase();
    }

    if (isLab !== undefined) {
      where.isLab = isLab === "true";
    }

    if (availabilityMode) {
      where.availabilityMode = availabilityMode.toUpperCase();
    }

    let spaces = await prisma.space.findMany({
      where,
      include: {
        building: true,
        floor: true,
        equipments: true,
      },
      orderBy: [{ building: { name: "asc" } }, { name: "asc" }],
    });

    // Apply In-Memory / Relational Filters
    if (building) {
      const bSearch = building.toLowerCase();
      spaces = spaces.filter(
        (s) => s.building?.name?.toLowerCase().includes(bSearch) || s.building?.code?.toLowerCase() === bSearch
      );
    }

    if (buildingCode) {
      spaces = spaces.filter((s) => s.building?.code?.toUpperCase() === buildingCode.toUpperCase());
    }

    if (floor !== undefined) {
      const fNum = parseInt(floor, 10);
      spaces = spaces.filter((s) => s.floor?.floorNumber === fNum);
    }

    if (minCapacity) {
      const minCap = parseInt(minCapacity, 10);
      spaces = spaces.filter((s) => s.capacity >= minCap);
    }

    if (maxCapacity) {
      const maxCap = parseInt(maxCapacity, 10);
      spaces = spaces.filter((s) => s.capacity <= maxCap);
    }

    if (facility) {
      const facSearch = facility.toUpperCase();
      spaces = spaces.filter((s) => (s.facilities || "").toUpperCase().includes(facSearch));
    }

    res.json({
      count: spaces.length,
      spaces: spaces.map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        type: s.type,
        capacity: s.capacity,
        isLab: s.isLab,
        isActive: s.isActive,
        facilities: s.facilities,
        description: s.description,
        building: s.building
          ? {
              id: s.building.id,
              name: s.building.name,
              code: s.building.code,
              type: s.building.type,
            }
          : null,
        floor: s.floor
          ? {
              id: s.floor.id,
              floorNumber: s.floor.floorNumber,
              name: s.floor.name,
            }
          : null,
        equipmentCount: s.equipments?.length || 0,
        availabilityMode: s.availabilityMode,
        verificationStatus: s.verificationStatus,
        sourceId: s.sourceId,
      })),
    });
  } catch (error) {
    console.error("GET /api/spaces error:", error);
    res.status(500).json({ message: "Failed to browse spaces", error: error.message });
  }
});

/**
 * GET /api/spaces/:id
 * Retrieve comprehensive details for a specific space.
 */
router.get("/spaces/:id", async (req, res) => {
  try {
    const spaceId = parseInt(req.params.id, 10);
    if (isNaN(spaceId)) {
      return res.status(400).json({ message: "Invalid space ID parameter." });
    }

    const space = await prisma.space.findUnique({
      where: { id: spaceId },
      include: {
        building: {
          include: { campus: true },
        },
        floor: true,
        equipments: true,
        bookings: {
          where: { status: "CONFIRMED" },
          select: {
            id: true,
            title: true,
            date: true,
            startTime: true,
            endTime: true,
            status: true,
          },
        },
      },
    });

    if (!space) {
      return res.status(404).json({ message: `Space with ID ${spaceId} not found.` });
    }

    res.json({
      space: {
        ...space,
        campus: space.building?.campus?.name || "SRMIST Kattankulathur",
        confirmedBookingsCount: space.bookings?.length || 0,
      },
    });
  } catch (error) {
    console.error("GET /api/spaces/:id error:", error);
    res.status(500).json({ message: "Failed to fetch space details", error: error.message });
  }
});

/**
 * POST /api/spaces/:id/check-availability
 * Evaluates whether a space is available for a specified date and time window.
 */
router.post("/spaces/:id/check-availability", authenticate, async (req, res) => {
  try {
    const spaceId = parseInt(req.params.id, 10);
    const { eventDate, startTime, endTime, expectedAttendees, requiredFacilities, equipmentRequests } = req.body;

    if (!eventDate || !startTime || !endTime) {
      return res.status(400).json({
        message: "eventDate (YYYY-MM-DD), startTime (HH:MM), and endTime (HH:MM) are required.",
      });
    }

    const result = await checkSpaceAvailability({
      spaceId,
      eventDate,
      startTime,
      endTime,
      expectedAttendees: parseInt(expectedAttendees, 10) || 0,
      requiredFacilities: Array.isArray(requiredFacilities) ? requiredFacilities : [],
      equipmentRequests: Array.isArray(equipmentRequests) ? equipmentRequests : [],
    });

    if (!result.available) {
      const alternatives = await findAlternativeSpaces({
        preferredSpaceId: spaceId,
        eventDate,
        startTime,
        endTime,
        expectedAttendees: parseInt(expectedAttendees, 10) || 0,
        requiredFacilities: Array.isArray(requiredFacilities) ? requiredFacilities : [],
      });

      return res.json({
        available: false,
        reason: result.reason,
        code: result.code,
        conflictingBooking: result.conflictingBooking || null,
        conflictingTimetable: result.conflictingTimetable || null,
        alternatives: alternatives.map((a) => ({
          id: a.id,
          name: a.name,
          capacity: a.capacity,
          building: a.building?.name,
          facilities: a.facilities,
        })),
      });
    }

    res.json({
      available: true,
      message: "Space is available for the requested time window.",
      space: {
        id: result.space.id,
        name: result.space.name,
        capacity: result.space.capacity,
      },
    });
  } catch (error) {
    console.error("POST /api/spaces/:id/check-availability error:", error);
    res.status(500).json({ message: "Availability check failed", error: error.message });
  }
});

module.exports = router;
