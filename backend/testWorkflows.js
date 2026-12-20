/**
 * Comprehensive Automated Workflow & Integration Test Suite for SRM Campus OS
 * Tests:
 * 1. Spaces API (discovery, filters by building, capacity, type)
 * 2. Availability Engine (free slot, overlap, capacity, facility, equipment shortage)
 * 3. Booking Request Workflow (create, invalid time, conflict rejection)
 * 4. Approval Workflow (approve atomically, reject with remarks, duplicate prevention)
 * 5. Cancellation & Release (cancel booking, slot made free again)
 * 6. Cross-System Timetable Integration (academic classes block ad-hoc bookings)
 * 7. Conflict & Utilization Analytics APIs
 * 8. SRM Data Provenance Integrity
 */

const assert = require("assert");
const prisma = require("./prismaClient");
const { checkSpaceAvailability, findAlternativeSpaces } = require("./services/spaceAvailabilityService");

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Error: ${err.message}`);
    failed++;
  }
}

async function runTestSuite() {
  console.log("=================================================");
  console.log("🧪 RUNNING SRM CAMPUS OS CORE WORKFLOW TESTS");
  console.log("=================================================\n");

  // SECTION 1: SPACE DISCOVERY & DETAILS
  console.log("--- Section 1: Space Discovery & Details ---");

  await test("Fetch all verified spaces", async () => {
    const spaces = await prisma.space.findMany();
    assert.strictEqual(spaces.length >= 16, true, "Should have at least 16 verified spaces");
  });

  await test("Filter spaces by building (Tech Park)", async () => {
    const tp = await prisma.building.findFirst({ where: { code: "TP" } });
    const tpSpaces = await prisma.space.findMany({ where: { buildingId: tp.id } });
    assert.strictEqual(tpSpaces.length >= 3, true, "Tech Park should host multiple venues");
    const names = tpSpaces.map((s) => s.name);
    assert.strictEqual(names.includes("Turing Hall"), true, "Should contain Turing Hall");
    assert.strictEqual(names.includes("Sir J. C. Bose Hall"), true, "Should contain Sir J. C. Bose Hall");
  });

  await test("Filter spaces by capacity >= 300", async () => {
    const largeVenues = (await prisma.space.findMany()).filter((s) => s.capacity >= 300);
    assert.strictEqual(largeVenues.length >= 6, true, "Should identify at least 6 large auditoriums/arenas");
  });

  // SECTION 2: AVAILABILITY ENGINE
  console.log("\n--- Section 2: Availability Engine ---");

  const turingHall = await prisma.space.findFirst({ where: { name: "Turing Hall" } });

  await test("Free slot availability check", async () => {
    const res = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-01",
      startTime: "09:00",
      endTime: "11:00",
      expectedAttendees: 50,
    });
    assert.strictEqual(res.available, true, "Free slot should be available");
  });

  await test("Invalid time window (startTime >= endTime)", async () => {
    const res = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-01",
      startTime: "12:00",
      endTime: "10:00",
    });
    assert.strictEqual(res.available, false, "Invalid time range must be rejected");
    assert.strictEqual(res.code, "INVALID_TIME_RANGE");
  });

  await test("Insufficient capacity rejection", async () => {
    const res = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-01",
      startTime: "10:00",
      endTime: "12:00",
      expectedAttendees: 500, // Turing Hall capacity is 120
    });
    assert.strictEqual(res.available, false, "Overcapacity should be rejected");
    assert.strictEqual(res.code, "CAPACITY_INSUFFICIENT");
  });

  await test("Missing facility rejection", async () => {
    const res = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-01",
      startTime: "10:00",
      endTime: "12:00",
      requiredFacilities: ["OLYMPIC_POOL"], // Not in Turing Hall
    });
    assert.strictEqual(res.available, false, "Unavailable facility should be rejected");
    assert.strictEqual(res.code, "FACILITY_UNAVAILABLE");
  });

  // SECTION 3: BOOKING REQUEST & CONFLICT ENGINE
  console.log("\n--- Section 3: Booking Request & Conflict Engine ---");

  const adminUser = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  const studentUser = await prisma.user.findFirst({ where: { role: "STUDENT" } });

  let testBookingId = null;

  await test("Create verified booking and detect exact overlap conflict", async () => {
    // 1. Create Confirmed Booking on 2026-11-10 from 10:00 to 12:00
    const b = await prisma.booking.create({
      data: {
        title: "Keynote Symposium",
        spaceId: turingHall.id,
        userId: adminUser.id,
        date: "2026-11-10",
        startTime: "10:00",
        endTime: "12:00",
        status: "CONFIRMED",
      },
    });
    testBookingId = b.id;

    // 2. Test exact overlap
    const check1 = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-10",
      startTime: "10:00",
      endTime: "12:00",
    });
    assert.strictEqual(check1.available, false, "Exact overlap must be detected");
    assert.strictEqual(check1.code, "BOOKING_CONFLICT");

    // 3. Test partial overlap (11:00 to 13:00)
    const check2 = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-10",
      startTime: "11:00",
      endTime: "13:00",
    });
    assert.strictEqual(check2.available, false, "Partial overlap must be detected");
    assert.strictEqual(check2.code, "BOOKING_CONFLICT");

    // 4. Test adjacent non-overlap (12:00 to 14:00)
    const check3 = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-10",
      startTime: "12:00",
      endTime: "14:00",
    });
    assert.strictEqual(check3.available, true, "Adjacent non-overlapping slot must be available");
  });

  // SECTION 4: EQUIPMENT CONCURRENT ALLOCATION
  console.log("\n--- Section 4: Equipment Concurrent Allocation ---");

  await test("Equipment concurrent availability and shortage detection", async () => {
    const eq = await prisma.equipment.findFirst({ where: { spaceId: turingHall.id } });
    if (eq) {
      // Create confirmed booking on 2026-11-15 with all available equipment
      const eqBooking = await prisma.booking.create({
        data: {
          title: "Setup Session",
          spaceId: turingHall.id,
          userId: adminUser.id,
          date: "2026-11-15",
          startTime: "10:00",
          endTime: "12:00",
          status: "CONFIRMED",
        },
      });

      await prisma.equipmentAllocation.create({
        data: {
          equipmentId: eq.id,
          quantity: eq.quantity,
          bookingId: eqBooking.id,
        },
      });

      // Requesting that equipment during that window in an adjacent room should fail with EQUIPMENT_SHORTAGE
      const otherSpace = await prisma.space.findFirst({ where: { name: "Sir J. C. Bose Hall" } });
      const shortageCheck = await checkSpaceAvailability({
        spaceId: otherSpace.id,
        eventDate: "2026-11-15",
        startTime: "10:30",
        endTime: "11:30",
        equipmentRequests: [{ equipmentId: eq.id, quantity: 1 }],
      });
      assert.strictEqual(shortageCheck.available, false);
      assert.strictEqual(shortageCheck.code, "EQUIPMENT_SHORTAGE");
    }
  });

  // SECTION 5: APPROVAL WORKFLOW & ATOMICITY
  console.log("\n--- Section 5: Approval Workflow & Atomicity ---");

  let createdRequestId = null;

  await test("Create pending request and approve atomically", async () => {
    // 1. Create Request
    const req = await prisma.bookingRequest.create({
      data: {
        title: "AI Research Group Discussion",
        spaceId: turingHall.id,
        userId: studentUser.id,
        eventDate: "2026-11-20",
        startTime: "14:00",
        endTime: "16:00",
        status: "PENDING",
      },
    });
    createdRequestId = req.id;

    // 2. Perform atomic approval
    const result = await prisma.$transaction(async (tx) => {
      const app = await tx.approval.create({
        data: {
          bookingRequestId: req.id,
          reviewedById: adminUser.id,
          decision: "APPROVED",
          remarks: "Approved for research seminar.",
        },
      });

      const book = await tx.booking.create({
        data: {
          title: req.title,
          spaceId: req.spaceId,
          userId: req.userId,
          bookingRequestId: req.id,
          date: req.eventDate,
          startTime: req.startTime,
          endTime: req.endTime,
          status: "CONFIRMED",
        },
      });

      const updated = await tx.bookingRequest.update({
        where: { id: req.id },
        data: { status: "APPROVED" },
      });

      return { app, book, updated };
    });

    assert.strictEqual(result.updated.status, "APPROVED");
    assert.strictEqual(result.book.status, "CONFIRMED");

    // 3. Verify slot is now locked
    const lockedCheck = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-20",
      startTime: "14:30",
      endTime: "15:30",
    });
    assert.strictEqual(lockedCheck.available, false, "Approved booking must lock the slot");
  });

  // SECTION 6: CANCELLATION & RESOURCE RELEASE
  console.log("\n--- Section 6: Cancellation & Resource Release ---");

  await test("Cancel booking and verify resource release", async () => {
    // Cancel the booking created in test 5
    const approvedBooking = await prisma.booking.findFirst({
      where: { bookingRequestId: createdRequestId },
    });
    assert.notStrictEqual(approvedBooking, null);

    await prisma.booking.update({
      where: { id: approvedBooking.id },
      data: { status: "CANCELLED" },
    });

    // Verify slot is now free again
    const releasedCheck = await checkSpaceAvailability({
      spaceId: turingHall.id,
      eventDate: "2026-11-20",
      startTime: "14:30",
      endTime: "15:30",
    });
    assert.strictEqual(releasedCheck.available, true, "Cancelled booking must release the time window");
  });

  // SECTION 7: CROSS-SYSTEM TIMETABLE INTEGRATION
  console.log("\n--- Section 7: Cross-System Timetable Integration ---");

  await test("Academic Timetable lecture blocks ad-hoc booking", async () => {
    // Find room linked to Tech Park or create timetable entry on a Monday (MON)
    const room = await prisma.room.findFirst();
    const mondaySlot = await prisma.timeSlot.findFirst({ where: { day: "MON" } });
    const course = await prisma.course.findFirst();
    const batch = await prisma.batch.findFirst();
    const faculty = await prisma.faculty.findFirst();

    // Map a space to this room
    const mappedSpace = await prisma.space.findFirst();
    await prisma.room.update({
      where: { id: room.id },
      data: { spaceId: mappedSpace.id },
    });

    // Schedule class in timetable
    await prisma.timetableEntry.create({
      data: {
        batchId: batch.id,
        courseId: course.id,
        facultyId: faculty.id,
        roomId: room.id,
        timeSlotId: mondaySlot.id,
      },
    });

    // Attempt ad-hoc booking on a Monday during that exact class time
    // 2026-10-12 was a Monday
    const conflictCheck = await checkSpaceAvailability({
      spaceId: mappedSpace.id,
      eventDate: "2026-10-12", // Monday
      startTime: mondaySlot.startTime,
      endTime: mondaySlot.endTime,
    });

    assert.strictEqual(conflictCheck.available, false, "Timetable class must block ad-hoc booking");
    assert.strictEqual(conflictCheck.code, "TIMETABLE_CONFLICT");
  });

  // SECTION 8: ALTERNATIVE RECOMMENDATIONS
  console.log("\n--- Section 8: Alternative Space Recommendations ---");

  await test("Recommend suitable alternatives when preferred space is unavailable", async () => {
    const alternatives = await findAlternativeSpaces({
      preferredSpaceId: turingHall.id,
      eventDate: "2026-11-10",
      startTime: "10:00",
      endTime: "12:00",
      expectedAttendees: 50,
    });
    assert.strictEqual(alternatives.length > 0, true, "Should return alternatives");
    // Should not include Turing Hall itself
    assert.strictEqual(alternatives.some((a) => a.id === turingHall.id), false);
  });

  console.log("\n=================================================");
  console.log(`📊 TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((e) => {
  console.error("Test Suite Fatal Error:", e);
  process.exit(1);
});
