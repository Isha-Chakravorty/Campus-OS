const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

// ==========================================
// DATA IMPORTS (EXISTING & SRM EXTENSIONS)
// ==========================================
const departments = require("./data/departments");
const batches = require("./data/batches");
const facultyData = require("./data/faculty");
const courses = require("./data/courses");
const timeSlots = require("./data/timeslots");
const availability = require("./data/availability");
const users = require("./data/users");
const rooms = require("./data/rooms");

// SRM Verified & Demo Datasets
const srmCampus = require("./srm/campus");
const srmBuildings = require("./srm/buildings");
const srmFloors = require("./srm/floors");
const srmVenues = require("./srm/venues");
const srmEquipment = require("./srm/equipment");
const srmDemoOperations = require("./srm/demoOperations");

async function main() {
  console.log("🌱 Starting SRM Master Seed (Campus OS Edition)");

  // ----------------------------------
  // 1. CLEAN DATABASE (SAFE DEPENDENCY ORDER)
  // ----------------------------------
  await prisma.approval.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.bookingRequest.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.timetableEntry.deleteMany();
  await prisma.facultyAvailability.deleteMany();
  await prisma.user.deleteMany();
  await prisma.course.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.department.deleteMany();
  await prisma.timeSlot.deleteMany();
  await prisma.room.deleteMany();
  await prisma.space.deleteMany();
  await prisma.floor.deleteMany();
  await prisma.building.deleteMany();
  await prisma.campus.deleteMany();

  console.log("🧹 Previous database records cleared.");

  // ----------------------------------
  // 2. SEED SRM CAMPUS, BUILDINGS & FLOORS
  // ----------------------------------
  const campus = await prisma.campus.create({
    data: srmCampus,
  });

  const buildingMap = {};
  for (const b of srmBuildings) {
    const createdBuilding = await prisma.building.create({
      data: {
        name: b.name,
        code: b.code,
        type: b.type,
        floorsCount: b.floorsCount,
        description: b.description,
        address: b.address,
        latitude: b.latitude,
        longitude: b.longitude,
        campusId: campus.id,
        sourceId: b.sourceId,
        verificationStatus: b.verificationStatus,
      },
    });
    buildingMap[b.code] = createdBuilding;
  }

  const floorMap = {};
  for (const f of srmFloors) {
    const building = buildingMap[f.buildingCode];
    if (building) {
      const createdFloor = await prisma.floor.create({
        data: {
          buildingId: building.id,
          floorNumber: f.floorNumber,
          name: f.name,
          sourceId: f.sourceId,
          verificationStatus: "VERIFIED_OFFICIAL",
        },
      });
      floorMap[`${f.buildingCode}_${f.floorNumber}`] = createdFloor;
    }
  }

  // ----------------------------------
  // 3. SEED SRM SPACES / VENUES
  // ----------------------------------
  const spaceMap = {};
  for (const v of srmVenues) {
    const building = buildingMap[v.buildingCode];
    const floor = floorMap[`${v.buildingCode}_${v.floorNumber}`];

    const createdSpace = await prisma.space.create({
      data: {
        name: v.name,
        code: v.code,
        type: v.type,
        capacity: v.capacity,
        isLab: v.isLab,
        isActive: true,
        facilities: v.facilities,
        description: v.description,
        buildingId: building.id,
        floorId: floor ? floor.id : null,
        sourceId: v.sourceId,
        verificationStatus: v.verificationStatus,
        availabilityMode: v.availabilityMode,
      },
    });
    spaceMap[v.code] = createdSpace;
  }

  // ----------------------------------
  // 4. SEED SRM EQUIPMENT
  // ----------------------------------
  for (const eq of srmEquipment) {
    const space = spaceMap[eq.spaceCode];
    await prisma.equipment.create({
      data: {
        name: eq.name,
        category: eq.category,
        quantity: eq.quantity,
        spaceId: space ? space.id : null,
        status: eq.status,
        sourceId: eq.sourceId,
        verificationStatus: eq.verificationStatus,
      },
    });
  }

  // ----------------------------------
  // 5. SEED DEPARTMENTS (CORE TIMETABLE)
  // ----------------------------------
  await prisma.department.createMany({ data: departments });
  const deptRows = await prisma.department.findMany();
  const deptMap = {};
  deptRows.forEach((d) => (deptMap[d.code] = d.id));

  // ----------------------------------
  // 6. SEED ROOMS (BACKWARD COMPATIBLE & LINKED TO SRM SPACES/BUILDINGS)
  // ----------------------------------
  const defaultBuilding = buildingMap["TP"]; // Link legacy rooms to Tech Park
  for (const r of rooms) {
    await prisma.room.create({
      data: {
        name: r.name,
        type: r.type,
        capacity: r.capacity,
        isLab: r.isLab || r.type === "LAB",
        buildingId: defaultBuilding ? defaultBuilding.id : null,
      },
    });
  }

  // ----------------------------------
  // 7. SEED BATCHES
  // ----------------------------------
  await prisma.batch.createMany({
    data: batches.map((b) => ({
      semester: b.semester,
      size: b.size,
      departmentId: deptMap[b.department],
    })),
  });
  const batchRows = await prisma.batch.findMany();

  // ----------------------------------
  // 8. SEED FACULTY
  // ----------------------------------
  await prisma.faculty.createMany({
    data: facultyData.map((f) => ({
      name: f.name,
      email: f.email,
      departmentId: deptMap[f.department],
      maxLoad: f.maxLoad,
      maxWeeklyLoad: f.maxWeeklyLoad,
    })),
  });
  const facultyRows = await prisma.faculty.findMany();
  const facultyMap = {};
  facultyRows.forEach((f) => (facultyMap[f.name] = f.id));

  // ----------------------------------
  // 9. SEED COURSES
  // ----------------------------------
  await prisma.course.createMany({
    data: courses.map((c) => ({
      name: c.name,
      code: c.code,
      type: c.type,
      weeklyHours: c.weeklyHours,
      facultyId: facultyMap[c.faculty],
      departmentId: deptMap[c.department],
    })),
  });

  // ----------------------------------
  // 10. SEED TIMESLOTS
  // ----------------------------------
  await prisma.timeSlot.createMany({ data: timeSlots });
  const slotRows = await prisma.timeSlot.findMany();

  // ----------------------------------
  // 11. SEED FACULTY AVAILABILITY
  // ----------------------------------
  await prisma.facultyAvailability.createMany({
    data: availability.flatMap((a) => {
      const facultyId = facultyMap[a.faculty];
      return slotRows
        .filter((s) => a.days.includes(s.day) && a.slots.includes(s.startTime))
        .map((s) => ({
          facultyId,
          timeSlotId: s.id,
        }));
    }),
  });

  // ----------------------------------
  // 12. SEED USERS
  // ----------------------------------
  const hashedPassword = await bcrypt.hash("password123", 10);
  const userMap = {};

  for (const u of users) {
    const createdUser = await prisma.user.create({
      data: {
        name: u.name,
        email: u.email,
        password: hashedPassword,
        role: u.role,
        facultyId: u.faculty ? facultyMap[u.faculty] : null,
        batchId: u.batch
          ? batchRows.find(
              (b) =>
                b.semester === u.batch.semester &&
                deptMap[u.batch.department] === b.departmentId
            )?.id
          : null,
      },
    });
    userMap[u.email] = createdUser;
  }

  // ----------------------------------
  // 13. SEED DEMO OPERATIONAL DATA (BOOKINGS & APPROVALS)
  // ----------------------------------
  for (const demo of srmDemoOperations) {
    const space = spaceMap[demo.spaceCode];
    const user = userMap[demo.userEmail];

    if (space && user) {
      const req = await prisma.bookingRequest.create({
        data: {
          title: demo.title,
          description: demo.requestDescription,
          spaceId: space.id,
          userId: user.id,
          eventDate: demo.date,
          startTime: demo.startTime,
          endTime: demo.endTime,
          status: demo.status === "CONFIRMED" ? "APPROVED" : "PENDING",
          expectedAttendees: demo.expectedAttendees,
          sourceId: demo.sourceId,
          verificationStatus: demo.verificationStatus,
        },
      });

      if (demo.approvalDecision && userMap["admin@uni.com"]) {
        await prisma.approval.create({
          data: {
            bookingRequestId: req.id,
            reviewedById: userMap["admin@uni.com"].id,
            decision: demo.approvalDecision,
            remarks: demo.remarks,
            sourceId: demo.sourceId,
            verificationStatus: demo.verificationStatus,
          },
        });

        await prisma.booking.create({
          data: {
            title: demo.title,
            spaceId: space.id,
            userId: user.id,
            bookingRequestId: req.id,
            date: demo.date,
            startTime: demo.startTime,
            endTime: demo.endTime,
            status: "CONFIRMED",
            sourceId: demo.sourceId,
            verificationStatus: demo.verificationStatus,
          },
        });
      }
    }
  }

  console.log("✅ SRM Master Seed completed successfully!");
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
