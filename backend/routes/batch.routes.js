const express = require("express");
const prisma = require("../prismaClient");
const { authenticate, authorizeAdmin } = require("../middlewares/auth.middleware");

const router = express.Router();

/**
 * Handler to create a Batch (ADMIN)
 */
async function handleCreateBatch(req, res) {
  try {
    const { semester, size, departmentId } = req.body;

    if (!semester || !size || !departmentId) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "semester, size, and departmentId are required fields",
        },
        message: "All fields are required",
      });
    }

    const parsedSem = parseInt(semester, 10);
    const parsedSize = parseInt(size, 10);
    const parsedDeptId = parseInt(departmentId, 10);

    if (isNaN(parsedSem) || isNaN(parsedSize) || isNaN(parsedDeptId)) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "semester, size, and departmentId must be integers",
        },
        message: "Invalid numerical values provided",
      });
    }

    const batch = await prisma.batch.create({
      data: {
        semester: parsedSem,
        size: parsedSize,
        departmentId: parsedDeptId,
      },
    });

    res.status(201).json(batch);
  } catch (error) {
    console.error("Create batch error:", error);
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Failed to create batch" },
      message: "Failed to create batch",
    });
  }
}

/**
 * Handler to list Batches (authenticated)
 */
async function handleListBatches(req, res) {
  try {
    const batches = await prisma.batch.findMany({
      include: { department: true },
    });
    res.json(batches);
  } catch (error) {
    console.error("GET batches error:", error);
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Failed to fetch batches" },
      message: "Failed to fetch batches",
    });
  }
}

// Canonical REST routes (Plural)
router.post("/batches", authenticate, authorizeAdmin, handleCreateBatch);
router.get("/batches", authenticate, handleListBatches);

// Legacy Compatibility Aliases (Singular)
router.post("/batch", authenticate, authorizeAdmin, handleCreateBatch);
router.get("/batch", authenticate, handleListBatches);

module.exports = router;
