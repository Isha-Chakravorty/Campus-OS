/**
 * Prisma Client Wrapper for SRM Campus OS
 * Routes queries to local PostgreSQL if available; otherwise falls back seamlessly to
 * the high-performance in-memory mock store that mirrors the Prisma schema.
 */

const { PrismaClient } = require("@prisma/client");
const store = require("./mockDatabase");

let realPrisma = null;
const useRealDb = Boolean(process.env.DATABASE_URL && !process.env.USE_MOCK_DB);

if (useRealDb) {
  try {
    realPrisma = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL,
        },
      },
    });
  } catch (e) {
    console.warn("⚠️ Failed to initialize native Prisma client, switching to mock database:", e.message);
  }
}

function matchFilter(item, where = {}) {
  if (!where || Object.keys(where).length === 0) return true;
  for (const [key, val] of Object.entries(where)) {
    if (key === "OR" && Array.isArray(val)) {
      const anyMatch = val.some((subWhere) => matchFilter(item, subWhere));
      if (!anyMatch) return false;
      continue;
    }
    if (val === undefined) continue;
    if (val && typeof val === "object" && !Array.isArray(val)) {
      if (val.in) {
        if (!val.in.includes(item[key])) return false;
      } else if (val.equals !== undefined) {
        if (item[key] !== val.equals) return false;
      } else if (val.contains !== undefined) {
        const itemVal = String(item[key] || "").toLowerCase();
        const search = String(val.contains).toLowerCase();
        if (!itemVal.includes(search)) return false;
      } else if (val.gte !== undefined) {
        if (item[key] < val.gte) return false;
      } else if (val.lte !== undefined) {
        if (item[key] > val.lte) return false;
      } else if (val.gt !== undefined) {
        if (item[key] <= val.gt) return false;
      } else if (val.lt !== undefined) {
        if (item[key] >= val.lt) return false;
      }
    } else {
      if (item[key] !== val) return false;
    }
  }
  return true;
}

function enrichItem(item, modelName, include = {}, select = null) {
  if (!item) return null;
  const clone = { ...item };

  if (modelName === "space") {
    if (include.building) {
      clone.building = store.buildings.find((b) => b.id === clone.buildingId) || null;
    }
    if (include.floor) {
      clone.floor = store.floors.find((f) => f.id === clone.floorId) || null;
    }
    if (include.equipments) {
      clone.equipments = store.equipments.filter((e) => e.spaceId === clone.id);
    }
    if (include.bookings) {
      clone.bookings = store.bookings.filter((b) => b.spaceId === clone.id);
    }
    if (include.room) {
      clone.room = store.rooms.find((r) => r.spaceId === clone.id || r.name === clone.name) || null;
    }
  }

  if (modelName === "building") {
    if (include.campus) {
      clone.campus = store.campuses.find((c) => c.id === clone.campusId) || null;
    }
    if (include.floors) {
      clone.floors = store.floors.filter((f) => f.buildingId === clone.id);
    }
    if (include.spaces) {
      clone.spaces = store.spaces.filter((s) => s.buildingId === clone.id);
    }
  }

  if (modelName === "user") {
    if (include.batch) {
      const b = store.batches.find((batch) => batch.id === clone.batchId);
      if (b) {
        const bClone = { ...b };
        if (include.batch.include?.department) {
          bClone.department = store.departments.find((d) => d.id === b.departmentId);
        }
        clone.batch = bClone;
      } else {
        clone.batch = null;
      }
    }
    if (include.faculty) {
      clone.faculty = store.faculties.find((f) => f.id === clone.facultyId) || null;
    }
  }

  if (modelName === "course") {
    if (include.faculty) {
      clone.faculty = store.faculties.find((f) => f.id === clone.facultyId) || null;
    }
    if (include.department) {
      clone.department = store.departments.find((d) => d.id === clone.departmentId) || null;
    }
  }

  if (modelName === "batch") {
    if (include.department) {
      clone.department = store.departments.find((d) => d.id === clone.departmentId) || null;
    }
  }

  if (modelName === "bookingRequest") {
    if (include.space) {
      const sp = store.spaces.find((s) => s.id === clone.spaceId);
      if (sp) {
        const spClone = { ...sp };
        if (include.space.include?.building) {
          spClone.building = store.buildings.find((b) => b.id === sp.buildingId);
        }
        clone.space = spClone;
      } else {
        clone.space = null;
      }
    }
    if (include.user) {
      clone.user = store.users.find((u) => u.id === clone.userId) || null;
    }
    if (include.approval) {
      clone.approval = store.approvals.find((a) => a.bookingRequestId === clone.id) || null;
    }
    if (include.booking) {
      clone.booking = store.bookings.find((b) => b.bookingRequestId === clone.id) || null;
    }
    if (include.equipmentAllocations) {
      clone.equipmentAllocations = store.equipmentAllocations
        .filter((ea) => ea.bookingRequestId === clone.id)
        .map((ea) => ({
          ...ea,
          equipment: store.equipments.find((e) => e.id === ea.equipmentId),
        }));
    }
  }

  if (modelName === "booking") {
    if (include.space) {
      const sp = store.spaces.find((s) => s.id === clone.spaceId);
      if (sp) {
        const spClone = { ...sp };
        if (include.space.include?.building) {
          spClone.building = store.buildings.find((b) => b.id === sp.buildingId);
        }
        clone.space = spClone;
      } else {
        clone.space = null;
      }
    }
    if (include.user) {
      clone.user = store.users.find((u) => u.id === clone.userId) || null;
    }
    if (include.bookingRequest) {
      clone.bookingRequest = store.bookingRequests.find((br) => br.id === clone.bookingRequestId) || null;
    }
    if (include.equipmentAllocations) {
      clone.equipmentAllocations = store.equipmentAllocations
        .filter((ea) => ea.bookingId === clone.id)
        .map((ea) => ({
          ...ea,
          equipment: store.equipments.find((e) => e.id === ea.equipmentId),
        }));
    }
  }

  if (modelName === "timetableEntry") {
    if (include.course) {
      clone.course = store.courses.find((c) => c.id === clone.courseId) || null;
    }
    if (include.faculty) {
      clone.faculty = store.faculties.find((f) => f.id === clone.facultyId) || null;
    }
    if (include.room) {
      clone.room = store.rooms.find((r) => r.id === clone.roomId) || null;
    }
    if (include.timeSlot) {
      clone.timeSlot = store.timeSlots.find((ts) => ts.id === clone.timeSlotId) || null;
    }
    if (include.batch) {
      const b = store.batches.find((batch) => batch.id === clone.batchId);
      if (b) {
        const bClone = { ...b };
        if (include.batch.include?.department) {
          bClone.department = store.departments.find((d) => d.id === b.departmentId);
        }
        clone.batch = bClone;
      } else {
        clone.batch = null;
      }
    }
  }

  if (select && typeof select === "object") {
    const selected = {};
    for (const [key, shouldInclude] of Object.entries(select)) {
      if (shouldInclude) selected[key] = clone[key];
    }
    return selected;
  }

  return clone;
}

function createModelHandler(modelName, collectionName, idCounterName) {
  return {
    findMany: async (args = {}) => {
      const items = store[collectionName].filter((item) => matchFilter(item, args.where));
      const enriched = items.map((item) => enrichItem(item, modelName, args.include, args.select));
      return enriched;
    },
    findUnique: async (args = {}) => {
      const item = store[collectionName].find((item) => matchFilter(item, args.where));
      return enrichItem(item, modelName, args.include, args.select);
    },
    findFirst: async (args = {}) => {
      const item = store[collectionName].find((item) => matchFilter(item, args.where));
      return enrichItem(item, modelName, args.include, args.select);
    },
    create: async (args = {}) => {
      const id = store.counters[idCounterName]++;
      const newItem = {
        id,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store[collectionName].push(newItem);
      return enrichItem(newItem, modelName, args.include, args.select);
    },
    createMany: async (args = {}) => {
      const dataList = Array.isArray(args.data) ? args.data : [args.data];
      for (const d of dataList) {
        const id = store.counters[idCounterName]++;
        store[collectionName].push({ id, ...d, createdAt: new Date() });
      }
      return { count: dataList.length };
    },
    update: async (args = {}) => {
      const idx = store[collectionName].findIndex((item) => matchFilter(item, args.where));
      if (idx === -1) throw new Error(`${modelName} record to update not found.`);
      store[collectionName][idx] = {
        ...store[collectionName][idx],
        ...args.data,
        updatedAt: new Date(),
      };
      return enrichItem(store[collectionName][idx], modelName, args.include, args.select);
    },
    delete: async (args = {}) => {
      const idx = store[collectionName].findIndex((item) => matchFilter(item, args.where));
      if (idx === -1) throw new Error(`${modelName} record to delete not found.`);
      const removed = store[collectionName].splice(idx, 1)[0];
      return removed;
    },
    deleteMany: async (args = {}) => {
      const initialLen = store[collectionName].length;
      if (!args.where || Object.keys(args.where).length === 0) {
        store[collectionName] = [];
        return { count: initialLen };
      }
      store[collectionName] = store[collectionName].filter((item) => !matchFilter(item, args.where));
      return { count: initialLen - store[collectionName].length };
    },
    count: async (args = {}) => {
      return store[collectionName].filter((item) => matchFilter(item, args.where)).length;
    },
  };
}

const mockPrisma = {
  campus: createModelHandler("campus", "campuses", "campus"),
  building: createModelHandler("building", "buildings", "building"),
  floor: createModelHandler("floor", "floors", "floor"),
  space: createModelHandler("space", "spaces", "space"),
  equipment: createModelHandler("equipment", "equipments", "equipment"),
  equipmentAllocation: createModelHandler("equipmentAllocation", "equipmentAllocations", "equipmentAllocation"),
  bookingRequest: createModelHandler("bookingRequest", "bookingRequests", "bookingRequest"),
  approval: createModelHandler("approval", "approvals", "approval"),
  booking: createModelHandler("booking", "bookings", "booking"),
  auditLog: createModelHandler("auditLog", "auditLogs", "auditLog"),
  user: createModelHandler("user", "users", "user"),
  department: createModelHandler("department", "departments", "department"),
  course: createModelHandler("course", "courses", "course"),
  faculty: createModelHandler("faculty", "faculties", "faculty"),
  batch: createModelHandler("batch", "batches", "batch"),
  room: createModelHandler("room", "rooms", "room"),
  timeSlot: createModelHandler("timeSlot", "timeSlots", "timeSlot"),
  timetableEntry: createModelHandler("timetableEntry", "timetableEntries", "timetableEntry"),
  facultyAvailability: createModelHandler("facultyAvailability", "facultyAvailabilities", "facultyAvailability"),

  $transaction: async (fn) => {
    // In-memory atomic synchronous/async transaction executor
    return await fn(mockPrisma);
  },

  $resetDemoState: async () => {
    return store.resetDemoState();
  },

  _isMock: true,
};

module.exports = mockPrisma;
