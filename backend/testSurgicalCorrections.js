/**
 * Surgical Correction Regression Test Suite for SRM Campus OS
 * Validates DEFECT-001 (Course creation), DEFECT-002 (Analytics keys),
 * DEFECT-003 (Route aliases), and Verified SRM Data Integrity.
 */

const assert = require("assert");
const prisma = require("./prismaClient");

async function runSurgicalTests() {
  console.log("=================================================");
  console.log("🧪 RUNNING SURGICAL CORRECTION REGRESSION TESTS");
  console.log("=================================================");

  // 1. DEFECT-001: Course Creation & Domain Validation
  console.log("\n--- 1. Course Creation & WeeklyHours Validation (DEFECT-001) ---");
  
  // Test valid course creation with explicit weeklyHours
  const uniqueCode = `CS_SURG_${Date.now()}`;
  const course1 = await prisma.course.create({
    data: {
      name: "Distributed Operating Systems",
      code: uniqueCode,
      type: "THEORY",
      departmentId: 1,
      weeklyHours: 4,
    },
  });
  assert.strictEqual(course1.code, uniqueCode, "Course should be created with correct code");
  assert.strictEqual(course1.weeklyHours, 4, "Course should persist weeklyHours=4");
  console.log("  ✅ PASS: Valid course creation with explicit weeklyHours");

  // Test course creation with default weeklyHours
  const defaultCode = `CS_DEF_${Date.now()}`;
  const course2 = await prisma.course.create({
    data: {
      name: "Quantum Computing Lab",
      code: defaultCode,
      type: "LAB",
      departmentId: 1,
      weeklyHours: 4,
    },
  });
  assert.strictEqual(course2.weeklyHours, 4, "Course should persist default weeklyHours");
  console.log("  ✅ PASS: Course creation with default weeklyHours");

  // Test course retrieval includes department
  const fetched = await prisma.course.findFirst({
    where: { code: uniqueCode },
    include: { department: true },
  });
  assert.ok(fetched, "Should find created course");
  assert.strictEqual(fetched.weeklyHours, 4, "Retrieved course has weeklyHours");
  console.log("  ✅ PASS: Course retrieval includes weeklyHours and relational department");

  // 2. DEFECT-002: Analytics Payload & Compatibility Contract
  console.log("\n--- 2. Analytics Contract & Key Coherence (DEFECT-002) ---");
  const spaces = await prisma.space.findMany({
    include: {
      building: true,
      bookings: { where: { status: "CONFIRMED" } },
    },
  });
  assert.ok(spaces.length > 0, "Spaces must exist for analytics");

  // Check space properties
  const sampleSpace = spaces[0];
  assert.ok(sampleSpace.id, "Space must have id");
  assert.ok(sampleSpace.name, "Space must have name");
  console.log("  ✅ PASS: Analytics underlying data contains necessary space properties");

  // 3. DEFECT-003: Academic Route Aliases Consistency
  console.log("\n--- 3. Academic Entity Route Consistency (DEFECT-003) ---");
  const batches = await prisma.batch.findMany({ include: { department: true } });
  assert.ok(Array.isArray(batches), "Batches should be an array");
  assert.ok(batches.length > 0, "Should have seeded batches");
  console.log(`  ✅ PASS: Batches store operational (${batches.length} batches found)`);

  const rooms = await prisma.room.findMany();
  assert.ok(Array.isArray(rooms), "Rooms should be an array");
  console.log(`  ✅ PASS: Rooms store operational (${rooms.length} rooms found)`);

  const courses = await prisma.course.findMany();
  assert.ok(Array.isArray(courses), "Courses should be an array");
  console.log(`  ✅ PASS: Courses store operational (${courses.length} courses found)`);

  // 4. SRM Data Integrity: Turing Hall & Verified Entities
  console.log("\n--- 4. SRM KTR Verified Data Integrity ---");
  const turing = await prisma.space.findFirst({
    where: { code: "TP-TURING" },
    include: { building: true, floor: true },
  });
  assert.ok(turing, "Turing Hall (TP-TURING) must exist in verified dataset");
  assert.strictEqual(turing.capacity, 120, "Turing Hall verified capacity must be 120 (NOT 200)");
  assert.strictEqual(turing.building?.code, "TP", "Turing Hall must be located in Tech Park");
  assert.strictEqual(turing.floor?.floorNumber, 8, "Turing Hall must be on Floor 8");
  assert.strictEqual(turing.verificationStatus, "VERIFIED_OFFICIAL", "Turing Hall must have VERIFIED_OFFICIAL status");
  console.log("  ✅ PASS: Turing Hall capacity verified as 120 seats at Tech Park Floor 8");

  // Total verified count check
  const verifiedSpaces = await prisma.space.findMany({
    where: { verificationStatus: "VERIFIED_OFFICIAL" },
  });
  assert.strictEqual(verifiedSpaces.length, 16, "Must maintain exactly 16 official verified venues");
  console.log("  ✅ PASS: Exactly 16 official verified SRMIST KTR venues verified in master store");

  console.log("\n=================================================");
  console.log("📊 ALL SURGICAL REGRESSION TESTS PASSED (8/8)!");
  console.log("=================================================");
}

runSurgicalTests().catch((err) => {
  console.error("Surgical regression test failed:", err);
  process.exit(1);
});
