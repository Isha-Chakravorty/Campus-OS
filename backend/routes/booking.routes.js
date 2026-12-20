/**
 * Booking Request & Reservation Routes for SRM Campus OS
 * Manages request creation, listing, cancellation, and retrieval.
 */

const express = require("express");
const prisma = require("../prismaClient");
const { authenticate } = require("../middlewares/auth.middleware");
const { checkSpaceAvailability, findAlternativeSpaces } = require("../services/spaceAvailabilityService");
const { recordAudit } = require("../services/auditService");

const router = express.Router();

/**
 * POST /api/bookings/request
 * Create a new campus resource booking request.
 */
router.post("/bookings/request", authenticate, async (req, res) => {
  try {
    const { title, description, spaceId, eventDate, startTime, endTime, expectedAttendees, equipment } = req.body;

    if (!title || !spaceId || !eventDate || !startTime || !endTime) {
      return res.status(400).json({
        message: "title, spaceId, eventDate (YYYY-MM-DD), startTime (HH:MM), and endTime (HH:MM) are required.",
        error: {
          code: "MISSING_REQUIRED_FIELDS",
          message: "title, spaceId, eventDate (YYYY-MM-DD), startTime (HH:MM), and endTime (HH:MM) are required.",
        },
      });
    }

    const sId = parseInt(spaceId, 10);
    const attendees = expectedAttendees ? parseInt(expectedAttendees, 10) : 0;
    const eqList = Array.isArray(equipment) ? equipment : [];

    // Check availability & conflicts
    const availCheck = await checkSpaceAvailability({
      spaceId: sId,
      eventDate,
      startTime,
      endTime,
      expectedAttendees: attendees,
      equipmentRequests: eqList,
    });

    if (!availCheck.available) {
      const alternatives = await findAlternativeSpaces({
        preferredSpaceId: sId,
        eventDate,
        startTime,
        endTime,
        expectedAttendees: attendees,
      });

      return res.status(409).json({
        message: availCheck.reason,
        code: availCheck.code,
        error: {
          code: availCheck.code,
          message: availCheck.reason,
        },
        conflictingBooking: availCheck.conflictingBooking || null,
        conflictingTimetable: availCheck.conflictingTimetable || null,
        alternatives: alternatives.map((a) => ({
          id: a.id,
          name: a.name,
          capacity: a.capacity,
          building: a.building?.name,
        })),
      });
    }

    // Create BookingRequest inside a transaction
    const createdRequest = await prisma.$transaction(async (tx) => {
      const newReq = await tx.bookingRequest.create({
        data: {
          title,
          description: description || "",
          spaceId: sId,
          userId: req.user.id,
          eventDate,
          startTime,
          endTime,
          status: "PENDING",
          expectedAttendees: attendees,
          verificationStatus: "DEMO_DATA",
          sourceId: "SRC_DEMO_001",
        },
        include: {
          space: { include: { building: true } },
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      });

      // Record required equipment allocations for this request
      for (const eqItem of eqList) {
        if (eqItem.equipmentId) {
          await tx.equipmentAllocation.create({
            data: {
              equipmentId: parseInt(eqItem.equipmentId, 10),
              quantity: parseInt(eqItem.quantity, 10) || 1,
              bookingRequestId: newReq.id,
            },
          });
        }
      }

      return newReq;
    });

    await recordAudit({
      action: "REQUEST_CREATED",
      entity: "BookingRequest",
      entityId: createdRequest.id,
      actor: req.user,
      metadata: { title, spaceId: sId, eventDate, startTime, endTime },
    });

    res.status(201).json({
      message: "Booking request submitted successfully and queued for administrative approval.",
      request: createdRequest,
    });
  } catch (error) {
    console.error("POST /api/bookings/request error:", error);
    res.status(500).json({ message: "Failed to submit booking request", error: error.message });
  }
});

/**
 * GET /api/bookings/request
 * List booking requests. Admins see all; faculty/students see their own.
 */
router.get("/bookings/request", authenticate, async (req, res) => {
  try {
    const where = {};
    if (req.user.role !== "ADMIN") {
      where.userId = req.user.id;
    }

    if (req.query.status) {
      where.status = req.query.status.toUpperCase();
    }

    const requests = await prisma.bookingRequest.findMany({
      where,
      include: {
        space: { include: { building: true } },
        user: { select: { id: true, name: true, email: true, role: true } },
        approval: true,
        booking: true,
        equipmentAllocations: { include: { equipment: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(requests);
  } catch (error) {
    console.error("GET /api/bookings/request error:", error);
    res.status(500).json({ message: "Failed to fetch booking requests", error: error.message });
  }
});

/**
 * GET /api/bookings/request/:id
 * Retrieve details of a specific booking request.
 */
router.get("/bookings/request/:id", authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const request = await prisma.bookingRequest.findUnique({
      where: { id },
      include: {
        space: { include: { building: true, floor: true } },
        user: { select: { id: true, name: true, email: true, role: true } },
        approval: { include: { reviewedBy: { select: { id: true, name: true, role: true } } } },
        booking: true,
        equipmentAllocations: { include: { equipment: true } },
      },
    });

    if (!request) {
      return res.status(404).json({ message: "Booking request not found." });
    }

    // Role verification
    if (req.user.role !== "ADMIN" && request.userId !== req.user.id) {
      return res.status(403).json({ message: "Unauthorized to view this request." });
    }

    res.json(request);
  } catch (error) {
    console.error("GET /api/bookings/request/:id error:", error);
    res.status(500).json({ message: "Failed to fetch request details", error: error.message });
  }
});

/**
 * GET /api/bookings
 * List confirmed campus bookings.
 */
router.get("/bookings", authenticate, async (req, res) => {
  try {
    const where = {};
    if (req.query.spaceId) {
      where.spaceId = parseInt(req.query.spaceId, 10);
    }
    if (req.query.date) {
      where.date = req.query.date;
    }
    if (req.query.status) {
      where.status = req.query.status.toUpperCase();
    }

    // If regular user requests own bookings only
    if (req.query.myBookings === "true" || (req.user.role !== "ADMIN" && !req.query.spaceId)) {
      where.userId = req.user.id;
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        space: { include: { building: true } },
        user: { select: { id: true, name: true, email: true, role: true } },
        equipmentAllocations: { include: { equipment: true } },
      },
      orderBy: [{ date: "desc" }, { startTime: "asc" }],
    });

    res.json(bookings);
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    res.status(500).json({ message: "Failed to fetch bookings", error: error.message });
  }
});

/**
 * GET /api/bookings/:id
 * Retrieve details of a confirmed booking.
 */
router.get("/bookings/:id", authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        space: { include: { building: true, floor: true } },
        user: { select: { id: true, name: true, email: true, role: true } },
        bookingRequest: true,
        equipmentAllocations: { include: { equipment: true } },
      },
    });

    if (!booking) {
      return res.status(404).json({ message: "Booking not found." });
    }

    res.json(booking);
  } catch (error) {
    console.error("GET /api/bookings/:id error:", error);
    res.status(500).json({ message: "Failed to fetch booking", error: error.message });
  }
});

/**
 * POST /api/bookings/:id/cancel
 * Cancel an active confirmed booking and release the time window and equipment.
 */
router.post("/bookings/:id/cancel", authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { reason } = req.body;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { bookingRequest: true },
    });

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found.",
        error: { code: "BOOKING_NOT_FOUND", message: "Booking not found." },
      });
    }

    // Permission check: only admin or the user who booked can cancel
    if (req.user.role !== "ADMIN" && booking.userId !== req.user.id) {
      return res.status(403).json({
        message: "Unauthorized to cancel this booking.",
        error: { code: "FORBIDDEN", message: "Unauthorized to cancel this booking." },
      });
    }

    if (booking.status === "CANCELLED") {
      return res.status(400).json({
        message: "Booking is already cancelled.",
        error: { code: "ALREADY_CANCELLED", message: "Booking is already cancelled." },
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedBooking = await tx.booking.update({
        where: { id },
        data: { status: "CANCELLED" },
      });

      if (booking.bookingRequestId) {
        await tx.bookingRequest.update({
          where: { id: booking.bookingRequestId },
          data: { status: "CANCELLED" },
        });
      }

      return updatedBooking;
    });

    await recordAudit({
      action: "BOOKING_CANCELLED",
      entity: "Booking",
      entityId: id,
      actor: req.user,
      metadata: { reason: reason || "User cancelled booking" },
    });

    res.json({
      message: "Booking successfully cancelled. The resource and equipment have been released.",
      booking: updated,
    });
  } catch (error) {
    console.error("POST /api/bookings/:id/cancel error:", error);
    res.status(500).json({ message: "Failed to cancel booking", error: error.message });
  }
});

module.exports = router;
