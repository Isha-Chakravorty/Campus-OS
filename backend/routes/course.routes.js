const express = require("express");
const prisma = require("../prismaClient");
const { authenticate, authorizeAdmin } = require("../middlewares/auth.middleware");

const router = express.Router();

/**
 * Handler for creating a Course (ADMIN)
 */
async function handleCreateCourse(req, res) {
  try {
    const { name, code, type, departmentId, weeklyHours, facultyId } = req.body;

    if (!name || !code || !type || !departmentId) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "name, code, type, and departmentId are required fields",
        },
        message: "All fields are required",
      });
    }

    // Check for existing course code uniqueness
    const existing = await prisma.course.findFirst({
      where: { code: String(code).trim() },
    });
    if (existing) {
      return res.status(409).json({
        error: {
          code: "DUPLICATE_COURSE",
          message: "Course code already exists",
        },
        message: "Course code already exists",
      });
    }

    // Validate and parse weeklyHours
    let parsedWeeklyHours = 4;
    if (weeklyHours !== undefined && weeklyHours !== null) {
      const parsed = parseInt(weeklyHours, 10);
      if (isNaN(parsed) || parsed <= 0) {
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "weeklyHours must be a positive integer",
          },
          message: "weeklyHours must be a positive integer",
        });
      }
      parsedWeeklyHours = parsed;
    }

    // Validate departmentId
    const parsedDeptId = parseInt(departmentId, 10);
    if (isNaN(parsedDeptId)) {
      return res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "departmentId must be a valid integer",
        },
        message: "Invalid departmentId",
      });
    }

    const course = await prisma.course.create({
      data: {
        name: String(name).trim(),
        code: String(code).trim(),
        type,
        departmentId: parsedDeptId,
        weeklyHours: parsedWeeklyHours,
        facultyId: facultyId ? parseInt(facultyId, 10) : null,
      },
    });

    res.status(201).json(course);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        error: {
          code: "DUPLICATE_COURSE",
          message: "Course code already exists",
        },
        message: "Course code already exists",
      });
    }
    console.error("POST course error:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to create course",
      },
      message: "Failed to create course",
    });
  }
}

/**
 * Handler for listing Courses (ADMIN)
 */
async function handleListCourses(req, res) {
  try {
    const courses = await prisma.course.findMany({
      include: {
        department: true,
      },
    });
    res.json(courses);
  } catch (error) {
    console.error("GET courses error:", error);
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to fetch courses",
      },
      message: "Failed to fetch courses",
    });
  }
}

// Canonical routes (Plural)
router.post("/courses", authenticate, authorizeAdmin, handleCreateCourse);
router.get("/courses", authenticate, authorizeAdmin, handleListCourses);

// Legacy Compatibility Aliases (Singular)
router.post("/course", authenticate, authorizeAdmin, handleCreateCourse);
router.get("/course", authenticate, authorizeAdmin, handleListCourses);

module.exports = router;
