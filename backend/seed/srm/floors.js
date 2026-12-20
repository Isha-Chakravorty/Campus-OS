const sources = require("./sources");

/**
 * Floors with verified physical evidence (documented through SHBF portal or library records)
 */

module.exports = [
  // Tech Park Floors
  { buildingCode: "TP", floorNumber: 1, name: "1st Floor (Ramanujan Hall Level)", sourceId: sources.SHBF_PORTAL.id },
  { buildingCode: "TP", floorNumber: 8, name: "8th Floor (Turing Hall Level)", sourceId: sources.SHBF_PORTAL.id },
  { buildingCode: "TP", floorNumber: 12, name: "12th Floor (Sir J. C. Bose Hall Level)", sourceId: sources.SHBF_PORTAL.id },

  // University Administrative Building Floors
  { buildingCode: "UB", floorNumber: 0, name: "Ground Floor (Central Library Entrance)", sourceId: sources.CENTRAL_LIBRARY.id },
  { buildingCode: "UB", floorNumber: 1, name: "1st Floor (Central Library Reading Wing)", sourceId: sources.CENTRAL_LIBRARY.id },
  { buildingCode: "UB", floorNumber: 2, name: "2nd Floor (Central Library Periodicals Wing)", sourceId: sources.CENTRAL_LIBRARY.id },
  { buildingCode: "UB", floorNumber: 3, name: "3rd Floor (Central Library Digital Resource Center)", sourceId: sources.CENTRAL_LIBRARY.id },
  { buildingCode: "UB", floorNumber: 15, name: "15th Floor (Executive Conference Chambers)", sourceId: sources.SHBF_PORTAL.id },

  // Electrical Sciences Block
  { buildingCode: "ES_BLOCK", floorNumber: 2, name: "2nd Floor (Faraday Hall Level)", sourceId: sources.SHBF_PORTAL.id },

  // Mechanical Engineering B-Block
  { buildingCode: "MECH_B", floorNumber: 1, name: "1st Floor (G. D. Naidu Hall Level)", sourceId: sources.SHBF_PORTAL.id },

  // Bioengineering Block
  { buildingCode: "BIO_ENG", floorNumber: 6, name: "6th Floor (Prof. G. N. Ramachandran Hall Level)", sourceId: sources.SHBF_PORTAL.id },

  // Dr. T. P. Ganesan Auditorium Complex
  { buildingCode: "TPGA", floorNumber: 0, name: "Ground Floor (Main Auditorium)", sourceId: sources.SHBF_PORTAL.id },
  { buildingCode: "TPGA", floorNumber: 1, name: "1st Floor (Mini Halls 1 & 2 Wing)", sourceId: sources.SHBF_PORTAL.id },

  // CRC Block
  { buildingCode: "CRC", floorNumber: 1, name: "1st Floor (Sir Vishveshvaraya Hall Level)", sourceId: sources.SHBF_PORTAL.id },

  // Medical College
  { buildingCode: "MED_COLLEGE", floorNumber: 1, name: "1st Floor (Hippocrates Auditorium Wing)", sourceId: sources.SHBF_PORTAL.id },

  // Sports Complex
  { buildingCode: "SPORTS_COMPLEX", floorNumber: 0, name: "Ground Level (Aquatic Arena & Indoor Stadium)", sourceId: sources.SPORTS_DIRECTORATE.id },
];
