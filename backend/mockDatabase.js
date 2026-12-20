/**
 * Unified In-Memory Mock Store for SRM Campus OS
 * Holds live synchronized state for all Prisma models with transaction isolation and relational queries.
 * Enables zero-external-dependency execution for testing, CI/CD, and local prototype runs.
 */

const bcrypt = require("bcrypt");

// Seed Datasets
const departmentsData = require("./seed/data/departments");
const batchesData = require("./seed/data/batches");
const facultyData = require("./seed/data/faculty");
const coursesData = require("./seed/data/courses");
const timeSlotsData = require("./seed/data/timeslots");
const availabilityData = require("./seed/data/availability");
const usersData = require("./seed/data/users");
const roomsData = require("./seed/data/rooms");

const srmCampus = require("./seed/srm/campus");
const srmBuildings = require("./seed/srm/buildings");
const srmFloors = require("./seed/srm/floors");
const srmVenues = require("./seed/srm/venues");
const srmEquipment = require("./seed/srm/equipment");
const srmDemoOperations = require("./seed/srm/demoOperations");

class MockDatabase {
  constructor() {
    this.reset();
  }

  reset() {
    this.counters = {
      campus: 1,
      building: 1,
      floor: 1,
      space: 1,
      equipment: 1,
      equipmentAllocation: 1,
      bookingRequest: 1,
      approval: 1,
      booking: 1,
      user: 1,
      department: 1,
      course: 1,
      faculty: 1,
      batch: 1,
      room: 1,
      timeSlot: 1,
      timetableEntry: 1,
      facultyAvailability: 1,
      auditLog: 1,
    };

    this.campuses = [];
    this.buildings = [];
    this.floors = [];
    this.spaces = [];
    this.equipments = [];
    this.equipmentAllocations = [];
    this.bookingRequests = [];
    this.approvals = [];
    this.bookings = [];
    this.users = [];
    this.departments = [];
    this.courses = [];
    this.faculties = [];
    this.batches = [];
    this.rooms = [];
    this.timeSlots = [];
    this.timetableEntries = [];
    this.facultyAvailabilities = [];
    this.auditLogs = [];

    this._seedInitialData();
  }

  _seedInitialData() {
    // 1. Campus
    const campusId = this.counters.campus++;
    const campus = { id: campusId, ...srmCampus, createdAt: new Date(), updatedAt: new Date() };
    this.campuses.push(campus);

    // 2. Buildings
    const buildingMap = {};
    for (const b of srmBuildings) {
      const bId = this.counters.building++;
      const building = { id: bId, ...b, campusId: campus.id, createdAt: new Date(), updatedAt: new Date() };
      this.buildings.push(building);
      buildingMap[b.code] = building;
    }

    // 3. Floors
    const floorMap = {};
    for (const f of srmFloors) {
      const b = buildingMap[f.buildingCode];
      if (b) {
        const fId = this.counters.floor++;
        const floor = {
          id: fId,
          buildingId: b.id,
          floorNumber: f.floorNumber,
          name: f.name,
          sourceId: f.sourceId,
          verificationStatus: "VERIFIED_OFFICIAL",
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        this.floors.push(floor);
        floorMap[`${f.buildingCode}_${f.floorNumber}`] = floor;
      }
    }

    // 4. Spaces / Venues
    const spaceMap = {};
    for (const v of srmVenues) {
      const b = buildingMap[v.buildingCode];
      const fl = floorMap[`${v.buildingCode}_${v.floorNumber}`];
      const sId = this.counters.space++;
      const space = {
        id: sId,
        name: v.name,
        code: v.code,
        type: v.type,
        capacity: v.capacity,
        isLab: v.isLab || false,
        isActive: true,
        facilities: v.facilities || "",
        description: v.description || "",
        buildingId: b.id,
        floorId: fl ? fl.id : null,
        sourceId: v.sourceId,
        verificationStatus: v.verificationStatus,
        availabilityMode: v.availabilityMode || "BOOKING_REQUIRED",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.spaces.push(space);
      spaceMap[v.code] = space;
    }

    // 5. Equipment
    for (const eq of srmEquipment) {
      const sp = spaceMap[eq.spaceCode];
      const eqId = this.counters.equipment++;
      this.equipments.push({
        id: eqId,
        name: eq.name,
        category: eq.category || "EQUIPMENT",
        quantity: eq.quantity || 1,
        spaceId: sp ? sp.id : null,
        status: eq.status || "OPERATIONAL",
        sourceId: eq.sourceId,
        verificationStatus: eq.verificationStatus,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // 6. Departments
    const deptMap = {};
    for (const d of departmentsData) {
      const dId = this.counters.department++;
      const dept = { id: dId, name: d.name, code: d.code, createdAt: new Date() };
      this.departments.push(dept);
      deptMap[d.code] = dept;
    }

    // 7. Rooms (link with backward compatible TP building)
    const tpBuilding = buildingMap["TP"];
    for (const r of roomsData) {
      const rId = this.counters.room++;
      this.rooms.push({
        id: rId,
        name: r.name,
        type: r.type,
        capacity: r.capacity,
        isLab: r.isLab || r.type === "LAB",
        buildingId: tpBuilding ? tpBuilding.id : null,
        spaceId: null,
        createdAt: new Date(),
      });
    }

    // 8. Batches
    for (const b of batchesData) {
      const bId = this.counters.batch++;
      this.batches.push({
        id: bId,
        semester: b.semester,
        size: b.size,
        departmentId: deptMap[b.department]?.id || 1,
        createdAt: new Date(),
      });
    }

    // 9. Faculty
    const facultyMap = {};
    for (const f of facultyData) {
      const fId = this.counters.faculty++;
      const fac = {
        id: fId,
        name: f.name,
        email: f.email,
        departmentId: deptMap[f.department]?.id || 1,
        maxLoad: f.maxLoad,
        maxWeeklyLoad: f.maxWeeklyLoad,
        createdAt: new Date(),
      };
      this.faculties.push(fac);
      facultyMap[f.name] = fac;
    }

    // 10. Courses
    for (const c of coursesData) {
      const cId = this.counters.course++;
      this.courses.push({
        id: cId,
        name: c.name,
        code: c.code,
        type: c.type,
        weeklyHours: c.weeklyHours,
        facultyId: facultyMap[c.faculty]?.id || null,
        departmentId: deptMap[c.department]?.id || 1,
        createdAt: new Date(),
      });
    }

    // 11. TimeSlots
    for (const ts of timeSlotsData) {
      const tsId = this.counters.timeSlot++;
      this.timeSlots.push({
        id: tsId,
        day: ts.day,
        startTime: ts.startTime,
        endTime: ts.endTime,
      });
    }

    // 12. Faculty Availability
    for (const a of availabilityData) {
      const fac = facultyMap[a.faculty];
      if (fac) {
        for (const slot of this.timeSlots) {
          if (a.days.includes(slot.day) && a.slots.includes(slot.startTime)) {
            const faId = this.counters.facultyAvailability++;
            this.facultyAvailabilities.push({
              id: faId,
              facultyId: fac.id,
              timeSlotId: slot.id,
            });
          }
        }
      }
    }

    // 13. Users
    const hashedPassword = bcrypt.hashSync("password123", 10);
    const userMap = {};
    for (const u of usersData) {
      const uId = this.counters.user++;
      let batchId = null;
      if (u.batch) {
        const bRow = this.batches.find(
          (b) => b.semester === u.batch.semester && b.departmentId === deptMap[u.batch.department]?.id
        );
        if (bRow) batchId = bRow.id;
      }

      const user = {
        id: uId,
        name: u.name,
        email: u.email,
        password: hashedPassword,
        role: u.role,
        facultyId: u.faculty ? facultyMap[u.faculty]?.id || null : null,
        batchId,
        createdAt: new Date(),
      };
      this.users.push(user);
      userMap[u.email] = user;
    }

    this._seedDemoOperations();
  }

  _seedDemoOperations() {
    const spaceMap = {};
    for (const sp of this.spaces) {
      spaceMap[sp.code] = sp;
    }
    const userMap = {};
    for (const u of this.users) {
      userMap[u.email] = u;
    }

    for (const op of srmDemoOperations) {
      const sp = spaceMap[op.spaceCode];
      const usr = userMap[op.userEmail];
      if (sp && usr) {
        const reqId = this.counters.bookingRequest++;
        const req = {
          id: reqId,
          title: op.title,
          description: op.requestDescription,
          spaceId: sp.id,
          userId: usr.id,
          eventDate: op.date,
          startTime: op.startTime,
          endTime: op.endTime,
          status: op.status === "CONFIRMED" ? "APPROVED" : "PENDING",
          expectedAttendees: op.expectedAttendees,
          sourceId: op.sourceId,
          verificationStatus: op.verificationStatus,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        this.bookingRequests.push(req);

        if (op.approvalDecision) {
          const adminUser = this.users.find((u) => u.role === "ADMIN");
          const appId = this.counters.approval++;
          this.approvals.push({
            id: appId,
            bookingRequestId: req.id,
            reviewedById: adminUser ? adminUser.id : usr.id,
            decision: op.approvalDecision,
            remarks: op.remarks,
            sourceId: op.sourceId,
            verificationStatus: op.verificationStatus,
            createdAt: new Date(),
          });

          const bookId = this.counters.booking++;
          this.bookings.push({
            id: bookId,
            title: op.title,
            spaceId: sp.id,
            userId: usr.id,
            bookingRequestId: req.id,
            date: op.date,
            startTime: op.startTime,
            endTime: op.endTime,
            status: "CONFIRMED",
            sourceId: op.sourceId,
            verificationStatus: op.verificationStatus,
            createdAt: new Date(),
          });
        }
      }
    }
  }

  resetDemoState() {
    // Reset only transient demo bookings, requests, approvals, and allocations
    // Master data (campuses, buildings, floors, spaces, equipment, depts, rooms, users) remains untouched!
    this.bookingRequests = [];
    this.approvals = [];
    this.bookings = [];
    this.equipmentAllocations = [];
    this.counters.bookingRequest = 1;
    this.counters.approval = 1;
    this.counters.booking = 1;
    this.counters.equipmentAllocation = 1;

    this._seedDemoOperations();

    return {
      success: true,
      restoredDemoBookings: this.bookings.length,
      restoredDemoRequests: this.bookingRequests.length,
      masterCampusEntitiesPreserved: {
        campuses: this.campuses.length,
        buildings: this.buildings.length,
        floors: this.floors.length,
        spaces: this.spaces.length,
        equipments: this.equipments.length,
        users: this.users.length,
      },
    };
  }
}

// Global Singleton Store
const store = new MockDatabase();

module.exports = store;
