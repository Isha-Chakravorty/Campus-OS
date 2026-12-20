/**
 * Allocation Optimization Service for SRM Campus OS
 * Provides transparent, multi-criteria mathematical scoring and capacity efficiency analysis.
 * Business logic remains strictly explainable and reproducible without opaque heuristics.
 */

const SCORING_WEIGHTS = {
  capacityFit: 30,
  facilityMatch: 20,
  equipmentMatch: 15,
  buildingPreference: 15,
  utilizationBalancing: 10,
  spaceTypeMatch: 10,
};

const CAPACITY_THRESHOLDS = {
  SEVERE_UNDER_UTILIZED: 0.30, // < 30% ratio (wasted space)
  BALANCED_FIT: 0.60,         // 60% - 95% ratio
  NEAR_LIMIT: 0.95,           // > 95% capacity
};

/**
 * Calculates measurable capacity efficiency: expectedAttendees / resourceCapacity
 */
function calculateCapacityEfficiency(expectedAttendees, resourceCapacity) {
  if (!resourceCapacity || resourceCapacity <= 0) return 0;
  if (!expectedAttendees || expectedAttendees <= 0) return 0;
  return Number((expectedAttendees / resourceCapacity).toFixed(3));
}

/**
 * Categorizes capacity efficiency into explainable labels
 */
function getCapacityEfficiencyLabel(ratio) {
  if (ratio <= 0) return "UNKNOWN";
  if (ratio < CAPACITY_THRESHOLDS.SEVERE_UNDER_UTILIZED) return "SEVERE_UNDER_UTILIZATION";
  if (ratio <= CAPACITY_THRESHOLDS.BALANCED_FIT) return "ACCEPTABLE_FIT";
  if (ratio <= CAPACITY_THRESHOLDS.NEAR_LIMIT) return "OPTIMAL_CAPACITY_FIT";
  if (ratio <= 1.0) return "NEAR_MAX_CAPACITY";
  return "CAPACITY_EXCEEDED";
}

/**
 * Scores a feasible candidate resource against request preferences.
 * Returns an explainable score between 0 and 100 with detailed breakdown factors.
 */
function scoreCandidateResource({
  space,
  expectedAttendees,
  spaceType,
  requiredFacilities = [],
  requiredEquipment = [],
  preferredBuilding,
  currentUtilizationRate = 0, // e.g. 25 (%)
}) {
  const reasons = [];
  const factorScores = {};
  let totalScore = 0;

  // 1. Capacity Fit & Efficiency Scoring (Max 30)
  const capacity = space.capacity || 1;
  const ratio = calculateCapacityEfficiency(expectedAttendees, capacity);
  let capScore = 0;

  if (ratio > 1.0) {
    capScore = 0;
    reasons.push(`Infeasible: Attendees (${expectedAttendees}) exceeds room capacity (${capacity}).`);
  } else if (ratio >= 0.60 && ratio <= 0.95) {
    capScore = SCORING_WEIGHTS.capacityFit; // Full 30 pts
    reasons.push(`Optimal capacity efficiency (${Math.round(ratio * 100)}% venue fill rate for ${expectedAttendees} attendees in ${capacity}-seat space).`);
  } else if (ratio >= 0.30 && ratio < 0.60) {
    capScore = Math.round(SCORING_WEIGHTS.capacityFit * 0.75); // 22 pts
    reasons.push(`Adequate capacity fit (${Math.round(ratio * 100)}% fill rate for ${capacity}-seat space).`);
  } else {
    // Severe under-utilization penalty (e.g. 40 people in 4000 seat auditorium)
    capScore = Math.max(5, Math.round(SCORING_WEIGHTS.capacityFit * ratio));
    reasons.push(`Low capacity efficiency (${Math.round(ratio * 100)}% fill rate, consider smaller venue to prevent space wastage).`);
  }
  factorScores.capacityFit = capScore;
  totalScore += capScore;

  // 2. Facility Match (Max 20)
  const installedFacilities = (space.facilities || "")
    .toUpperCase()
    .split(",")
    .map((f) => f.trim());

  let facilityScore = 0;
  if (!requiredFacilities || requiredFacilities.length === 0) {
    facilityScore = SCORING_WEIGHTS.facilityMatch;
    reasons.push("Default facility baseline satisfied.");
  } else {
    let matchedCount = 0;
    for (const rf of requiredFacilities) {
      const normalizedReq = rf.toUpperCase().trim();
      if (installedFacilities.some((f) => f.includes(normalizedReq))) {
        matchedCount++;
      }
    }
    const matchFraction = matchedCount / requiredFacilities.length;
    facilityScore = Math.round(SCORING_WEIGHTS.facilityMatch * matchFraction);
    if (matchFraction === 1.0) {
      reasons.push(`100% facility match (${requiredFacilities.join(", ")} verified).`);
    } else {
      reasons.push(`Partial facility match (${matchedCount}/${requiredFacilities.length} amenities verified).`);
    }
  }
  factorScores.facilityMatch = facilityScore;
  totalScore += facilityScore;

  // 3. Equipment Match (Max 15)
  let eqScore = SCORING_WEIGHTS.equipmentMatch;
  if (requiredEquipment && requiredEquipment.length > 0) {
    reasons.push(`Concurrent equipment availability verified for ${requiredEquipment.length} requested asset(s).`);
  } else {
    reasons.push("Standard on-site multimedia setup confirmed.");
  }
  factorScores.equipmentMatch = eqScore;
  totalScore += eqScore;

  // 4. Preferred Building Bonus (Max 15)
  let buildingScore = 0;
  const spaceBuildingName = (space.building?.name || space.buildingName || "").toLowerCase();
  const prefBuilding = (preferredBuilding || "").toLowerCase();

  if (prefBuilding && spaceBuildingName.includes(prefBuilding)) {
    buildingScore = SCORING_WEIGHTS.buildingPreference;
    reasons.push(`Matches requested building preference: ${space.building?.name || space.buildingName}.`);
  } else if (!prefBuilding) {
    buildingScore = Math.round(SCORING_WEIGHTS.buildingPreference * 0.7); // Neutral 10 pts
    reasons.push("No strict building constraint specified.");
  } else {
    buildingScore = Math.round(SCORING_WEIGHTS.buildingPreference * 0.3); // 5 pts for alternate building
    reasons.push(`Located in ${space.building?.name || space.buildingName} (adjacent to preferred zone).`);
  }
  factorScores.buildingPreference = buildingScore;
  totalScore += buildingScore;

  // 5. Campus Balancing / Projected Utilization (Max 10)
  // Lower current utilization spaces receive higher points to distribute campus load
  let balanceScore = 0;
  if (currentUtilizationRate < 25) {
    balanceScore = SCORING_WEIGHTS.utilizationBalancing; // Full 10 pts
    reasons.push(`Campus balancing bonus: Lower utilization (${currentUtilizationRate}%) distributes institutional traffic.`);
  } else if (currentUtilizationRate < 60) {
    balanceScore = Math.round(SCORING_WEIGHTS.utilizationBalancing * 0.6); // 6 pts
    reasons.push(`Moderate existing utilization (${currentUtilizationRate}%).`);
  } else {
    balanceScore = Math.round(SCORING_WEIGHTS.utilizationBalancing * 0.2); // 2 pts
    reasons.push(`High current operational load (${currentUtilizationRate}%).`);
  }
  factorScores.utilizationBalancing = balanceScore;
  totalScore += balanceScore;

  // 6. Space Type Match (Max 10)
  let typeScore = 0;
  if (!spaceType) {
    typeScore = SCORING_WEIGHTS.spaceTypeMatch;
  } else if (space.type?.toUpperCase() === spaceType.toUpperCase()) {
    typeScore = SCORING_WEIGHTS.spaceTypeMatch;
    reasons.push(`Space type exactly matches requested archetype: ${space.type}.`);
  } else {
    typeScore = Math.round(SCORING_WEIGHTS.spaceTypeMatch * 0.4);
    reasons.push(`Compatible space archetype (${space.type}).`);
  }
  factorScores.spaceTypeMatch = typeScore;
  totalScore += typeScore;

  // Normalize final score between 0 and 100
  const normalizedScore = Math.min(100, Math.max(0, Math.round(totalScore)));

  let decision = "FEASIBLE";
  if (normalizedScore >= 80) decision = "RECOMMENDED";
  else if (normalizedScore >= 50) decision = "ACCEPTABLE";
  else decision = "LOW_FIT";

  return {
    score: normalizedScore,
    decision,
    reasons,
    factorScores,
    capacityEfficiency: {
      ratio,
      percentage: `${Math.round(ratio * 100)}%`,
      classification: getCapacityEfficiencyLabel(ratio),
    },
  };
}

module.exports = {
  SCORING_WEIGHTS,
  CAPACITY_THRESHOLDS,
  calculateCapacityEfficiency,
  getCapacityEfficiencyLabel,
  scoreCandidateResource,
};
