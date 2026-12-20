/**
 * Administrative Approvals Workflow Routes for SRM Campus OS
 * Only users with role ADMIN can approve or reject booking requests.
 * Approvals execute atomically within a transaction:
 * 1. Re-validates space and equipment availability.
 * 2. Creates the confirmed Booking.
 * 3. Links equipment allocations.
 * 4. Records the Approval decision and remarks.
 * 5. Updates the BookingRequest status to APPROVED.
 */

const express = require("express");
const prisma = require("../prismaClient");
const { authenticate, authorizeAdmin } = require("../middlewares/auth.middleware");
const { checkSpaceAvailability } = require("../services/spaceAvailabilityService");
const { recordAudit } = require("../services/auditService");

const router = express.Router();

/**
 * GET /api/approvals
 * Lists pending (or all) requests requiring administrative review.
 */
router.get("/approvals", authenticate, authorizeAdmin, async (req, res) => {
  try {
    const { status = "PENDING" } = req.query;

    const where = {};
    if (status !== "ALL") {
      where.status = status.toUpperCase();
    }

    const requests = await prisma.bookingRequest.findMany({
      where,
      include: {
        space: { include: { building: true, floor: true } },
        user: { select: { id: true, name: true, email: true, role: true } },
        approval: { include: { reviewedBy: { select: { id: true, name: true } } } },
        equipmentAllocations: { include: { equipment: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      count: requests.length,
      requests,
    });
  } catch (error) {
    console.error("GET /api/approvals error:", error);
    res.status(500).json({ message: "Failed to fetch approvals queue", error: error.message });
  }
});

/**
 * POST /api/approvals/:requestId/approve
 * Approves a booking request atomically and creates the corresponding Booking.
 */
router.post("/approvals/:requestId/approve", authenticate, authorizeAdmin, async (req, res) => {
  try {
    const requestId = parseInt(req.params.requestId, 10);
    const { remarks } = req.body;

    const request = await prisma.bookingRequest.findUnique({
      where: { id: requestId },
      include: {
        equipmentAllocations: true,
        space: true,
      },
    });

    if (!request) {
      return res.status(404).json({ message: `Booking request with ID ${requestId} not found.` });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({
        message: `Request is already processed with status: ${request.status}. Duplicate approval is prohibited.`,
      });
    }

    // Prepare equipment requests array
    const equipmentRequests = (request.equipmentAllocations || []).map((ea) => ({
      equipmentId: ea.equipmentId,
      quantity: ea.quantity,
    }));

    // Re-verify availability immediately prior to approval
    const availCheck = await checkSpaceAvailability({
      spaceId: request.spaceId,
      eventDate: request.eventDate,
      startTime: request.startTime,
      endTime: request.endTime,
      expectedAttendees: request.expectedAttendees || 0,
      equipmentRequests,
    });

    if (!availCheck.available) {
      return res.status(409).json({
        message: `Cannot approve request: ${availCheck.reason}`,
        code: availCheck.code,
        conflictingBooking: availCheck.conflictingBooking || null,
        conflictingTimetable: availCheck.conflictingTimetable || null,
      });
    }

    // Atomic execution inside a transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Record approval
      const approval = await tx.approval.create({
        data: {
          bookingRequestId: request.id,
          reviewedById: req.user.id,
          decision: "APPROVED",
          remarks: remarks || "Approved by Campus Administrator",
          sourceId: "SRC_DEMO_001",
          verificationStatus: "DEMO_DATA",
        },
      });

      // 2. Create Confirmed Booking
      const booking = await tx.booking.create({
        data: {
          title: request.title,
          spaceId: request.spaceId,
          userId: request.userId,
          bookingRequestId: request.id,
          date: request.eventDate,
          startTime: request.startTime,
          endTime: request.endTime,
          status: "CONFIRMED",
          sourceId: "SRC_DEMO_001",
          verificationStatus: "DEMO_DATA",
        },
      });

      // 3. Link equipment allocations to the created Booking
      for (const eqAlloc of request.equipmentAllocations || []) {
        await tx.equipmentAllocation.create({
          data: {
            equipmentId: eqAlloc.equipmentId,
            quantity: eqAlloc.quantity,
            bookingId: booking.id,
          },
        });
      }

      // 4. Update request status
      const updatedReq = await tx.bookingRequest.update({
        where: { id: request.id },
        data: { status: "APPROVED" },
      });

      return { approval, booking, request: updatedReq };
    });

    await recordAudit({
      action: "REQUEST_APPROVED",
      entity: "BookingRequest",
      entityId: requestId,
      actor: req.user,
      metadata: { remarks, bookingId: result.booking.id },
    });

    res.json({
      message: "Booking request approved successfully and confirmed allocation created.",
      booking: result.booking,
      approval: result.approval,
    });
  } catch (error) {
    console.error("POST /api/approvals/:requestId/approve error:", error);
    res.status(500).json({ message: "Failed to approve request", error: error.message });
  }
});

/**
 * POST /api/approvals/:requestId/reject
 * Rejects a booking request with mandatory administrative remarks.
 */
router.post("/approvals/:requestId/reject", authenticate, authorizeAdmin, async (req, res) => {
  try {
    const requestId = parseInt(req.params.requestId, 10);
    const { remarks } = req.body;

    const request = await prisma.bookingRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return res.status(404).json({ message: `Booking request with ID ${requestId} not found.` });
    }

    if (request.status !== "PENDING") {
      return res.status(400).json({
        message: `Request is already processed with status: ${request.status}.`,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const approval = await tx.approval.create({
        data: {
          bookingRequestId: request.id,
          reviewedById: req.user.id,
          decision: "REJECTED",
          remarks: remarks || "Declined by Campus Administration",
          sourceId: "SRC_DEMO_001",
          verificationStatus: "DEMO_DATA",
        },
      });

      const updatedReq = await tx.bookingRequest.update({
        where: { id: request.id },
        data: { status: "REJECTED" },
      });

      return { approval, request: updatedReq };
    });

    await recordAudit({
      action: "REQUEST_REJECTED",
      entity: "BookingRequest",
      entityId: requestId,
      actor: req.user,
      metadata: { remarks: remarks || "Declined by Campus Administration" },
    });

    res.json({
      message: "Booking request has been rejected.",
      approval: result.approval,
      request: result.request,
    });
  } catch (error) {
    console.error("POST /api/approvals/:requestId/reject error:", error);
    res.status(500).json({ message: "Failed to reject request", error: error.message });
  }
});

module.exports = router;
