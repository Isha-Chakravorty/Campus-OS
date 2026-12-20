const express = require("express");
const prisma = require("../prismaClient");
const { authenticate, authorizeAdmin } = require("../middlewares/auth.middleware");

const router = express.Router();

/**
 * Handler to create a Room (ADMIN)
 */
async function handleCreateRoom(req, res) {
  try {
    const { name, roomNumber, type, capacity, isLab } = req.body;
    const roomName = name || roomNumber;

    if (!roomName || !type || !capacity) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "name (or roomNumber), type, and capacity are required fields",
        },
        message: "All fields are required",
      });
    }

    const parsedCap = parseInt(capacity, 10);
    if (isNaN(parsedCap) || parsedCap <= 0) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "capacity must be a positive integer",
        },
        message: "Invalid capacity value",
      });
    }

    // Check duplicate room name
    const existing = await prisma.room.findFirst({
      where: { name: String(roomName).trim() },
    });
    if (existing) {
      return res.status(409).json({
        error: {
          code: "DUPLICATE_ROOM",
          message: "Room already exists",
        },
        message: "Room already exists",
      });
    }

    const room = await prisma.room.create({
      data: {
        name: String(roomName).trim(),
        type,
        capacity: parsedCap,
        isLab: isLab !== undefined ? Boolean(isLab) : type === "LAB",
      },
    });

    res.status(201).json(room);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        error: {
          code: "DUPLICATE_ROOM",
          message: "Room already exists",
        },
        message: "Room already exists",
      });
    }
    console.error("Create room error:", error);
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Failed to create room" },
      message: "Failed to create room",
    });
  }
}

/**
 * Handler to list Rooms (ADMIN)
 */
async function handleListRooms(req, res) {
  try {
    const rooms = await prisma.room.findMany();
    res.json(rooms);
  } catch (error) {
    console.error("GET rooms error:", error);
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Failed to fetch rooms" },
      message: "Failed to fetch rooms",
    });
  }
}

// Canonical routes (Plural)
router.post("/rooms", authenticate, authorizeAdmin, handleCreateRoom);
router.get("/rooms", authenticate, authorizeAdmin, handleListRooms);

// Legacy Compatibility Aliases (Singular)
router.post("/room", authenticate, authorizeAdmin, handleCreateRoom);
router.get("/room", authenticate, authorizeAdmin, handleListRooms);

module.exports = router;
