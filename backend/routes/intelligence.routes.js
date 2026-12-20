/**
 * Intelligence & Optimization Routes for SRM Campus OS
 * Exposes:
 * 1. POST /api/intelligence/recommend — Multi-criteria resource recommendation & ranking
 * 2. POST /api/intelligence/resolve-conflict — Conflict detection & substitute recommendations
 * 3. GET /api/intelligence/insights — Campus-wide utilization insights & redistribution opportunities
 * 4. POST /api/intelligence/query — AI Campus Copilot query engine
 * 5. POST /api/simulation/run — What-If scenario impact modeling (Admin only)
 * 6. GET /api/intelligence/recommendation/:spaceId — Explainable decision breakdown
 */

const express = require("express");
const { authenticate, authorizeAdmin } = require("../middlewares/auth.middleware");
const { getResourceRecommendations } = require("../services/intelligence/resourceRecommendationService");
const { resolveConflict } = require("../services/intelligence/conflictResolutionService");
const { getUtilizationInsights } = require("../services/intelligence/utilizationInsightService");
const { processCampusQuery } = require("../services/intelligence/campusQueryService");
const { runSimulation } = require("../services/intelligence/simulationService");
const prisma = require("../prismaClient");
const { scoreCandidateResource } = require("../services/intelligence/allocationOptimizationService");

const router = express.Router();

/**
 * POST /api/intelligence/recommend
 * Multi-criteria ranking and recommendation engine.
 */
router.post("/intelligence/recommend", authenticate, async (req, res) => {
  try {
    const {
      eventDate,
      startTime,
      endTime,
      expectedAttendees,
      spaceType,
      requiredFacilities,
      requiredEquipment,
      preferredBuilding,
      limit,
    } = req.body;

    if (!eventDate || !startTime || !endTime) {
      return res.status(400).json({
        message: "eventDate, startTime, and endTime are required for resource recommendation.",
      });
    }

    const recommendations = await getResourceRecommendations({
      eventDate,
      startTime,
      endTime,
      expectedAttendees: expectedAttendees ? parseInt(expectedAttendees, 10) : 0,
      spaceType: spaceType || null,
      requiredFacilities: Array.isArray(requiredFacilities) ? requiredFacilities : [],
      requiredEquipment: Array.isArray(requiredEquipment) ? requiredEquipment : [],
      preferredBuilding: preferredBuilding || null,
      limit: limit ? parseInt(limit, 10) : 5,
    });

    res.json(recommendations);
  } catch (error) {
    console.error("POST /api/intelligence/recommend error:", error);
    res.status(500).json({ message: "Failed to generate resource recommendations", error: error.message });
  }
});

/**
 * POST /api/intelligence/resolve-conflict
 * Evaluates collisions and generates explainable alternative substitutions.
 */
router.post("/intelligence/resolve-conflict", authenticate, async (req, res) => {
  try {
    const {
      spaceId,
      eventDate,
      startTime,
      endTime,
      expectedAttendees,
      requiredFacilities,
      requiredEquipment,
    } = req.body;

    if (!spaceId || !eventDate || !startTime || !endTime) {
      return res.status(400).json({
        message: "spaceId, eventDate, startTime, and endTime are required to resolve conflicts.",
      });
    }

    const resolution = await resolveConflict({
      spaceId: parseInt(spaceId, 10),
      eventDate,
      startTime,
      endTime,
      expectedAttendees: expectedAttendees ? parseInt(expectedAttendees, 10) : 0,
      requiredFacilities: Array.isArray(requiredFacilities) ? requiredFacilities : [],
      requiredEquipment: Array.isArray(requiredEquipment) ? requiredEquipment : [],
    });

    res.json(resolution);
  } catch (error) {
    console.error("POST /api/intelligence/resolve-conflict error:", error);
    res.status(500).json({ message: "Failed to resolve conflict", error: error.message });
  }
});

/**
 * GET /api/intelligence/insights
 * Returns campus-wide utilization insights, demand concentration, and redistribution opportunities.
 */
router.get("/intelligence/insights", authenticate, async (req, res) => {
  try {
    const insights = await getUtilizationInsights();
    res.json(insights);
  } catch (error) {
    console.error("GET /api/intelligence/insights error:", error);
    res.status(500).json({ message: "Failed to compute utilization insights", error: error.message });
  }
});

/**
 * POST /api/intelligence/query
 * AI Campus Copilot Natural Language Query Processor.
 */
router.post("/intelligence/query", authenticate, async (req, res) => {
  try {
    const { query, sessionId } = req.body;
    if (!query || typeof query !== "string") {
      return res.status(400).json({
        message: "query text is required.",
        error: { code: "MISSING_QUERY", message: "query text is required." },
      });
    }

    const result = await processCampusQuery({ query, sessionId, user: req.user });
    res.json(result);
  } catch (error) {
    console.error("POST /api/intelligence/query error:", error);
    res.status(500).json({
      message: "Failed to process campus query",
      error: { code: "QUERY_EXECUTION_FAILED", message: error.message },
    });
  }
});

/**
 * POST /api/simulation/run
 * What-If scenario simulation engine. Admin only. Never mutates production database.
 */
router.post("/simulation/run", authenticate, authorizeAdmin, async (req, res) => {
  try {
    const {
      scenarioType,
      resourceId,
      buildingName,
      date,
      startTime,
      endTime,
      scenarios,
    } = req.body;

    const simulationResult = await runSimulation({
      scenarioType,
      resourceId,
      buildingName,
      date,
      startTime,
      endTime,
      scenarios,
    });

    res.json(simulationResult);
  } catch (error) {
    console.error("POST /api/simulation/run error:", error);
    res.status(500).json({ message: "Failed to execute campus simulation", error: error.message });
  }
});

/**
 * GET /api/intelligence/recommendation/:spaceId
 * Explainability breakdown: reproduces scoring and factor weights for any specific space.
 */
router.get("/intelligence/recommendation/:spaceId", authenticate, async (req, res) => {
  try {
    const spaceId = parseInt(req.params.spaceId, 10);
    const { expectedAttendees, spaceType, preferredBuilding } = req.query;

    const space = await prisma.space.findUnique({
      where: { id: spaceId },
      include: { building: true, floor: true },
    });

    if (!space) {
      return res.status(404).json({ message: "Space not found" });
    }

    const attendees = expectedAttendees ? parseInt(expectedAttendees, 10) : 50;

    const scoring = scoreCandidateResource({
      space,
      expectedAttendees: attendees,
      spaceType: spaceType || space.type,
      preferredBuilding: preferredBuilding || space.building?.name,
      currentUtilizationRate: 25,
    });

    res.json({
      resource: {
        id: space.id,
        name: space.name,
        building: space.building?.name,
        capacity: space.capacity,
        type: space.type,
      },
      expectedAttendees: attendees,
      ...scoring,
    });
  } catch (error) {
    console.error("GET /api/intelligence/recommendation/:spaceId error:", error);
    res.status(500).json({ message: "Failed to fetch recommendation explainability", error: error.message });
  }
});

module.exports = router;
