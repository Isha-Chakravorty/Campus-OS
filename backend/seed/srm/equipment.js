const sources = require("./sources");

/**
 * Verified Physical Equipment / Venue Assets
 * Directly documented as fixed installations in official venue profiles.
 */

module.exports = [
  // Dr. T. P. Ganesan Main Auditorium Fixed Equipment
  {
    name: "Concert Line-Array Audio System",
    category: "EQUIPMENT",
    quantity: 1,
    spaceCode: "TPGA-MAIN",
    status: "OPERATIONAL",
    sourceId: sources.SHBF_PORTAL.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "High-Lumen Theater Projection & Stage Lighting Grid",
    category: "EQUIPMENT",
    quantity: 1,
    spaceCode: "TPGA-MAIN",
    status: "OPERATIONAL",
    sourceId: sources.SHBF_PORTAL.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },

  // Turing Hall Fixed Equipment
  {
    name: "Interactive Digital Smart Podium with Touch Interface",
    category: "EQUIPMENT",
    quantity: 1,
    spaceCode: "TP-TURING",
    status: "OPERATIONAL",
    sourceId: sources.SHBF_PORTAL.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "High-Definition Ceiling Mounted Projector System",
    category: "EQUIPMENT",
    quantity: 1,
    spaceCode: "TP-TURING",
    status: "OPERATIONAL",
    sourceId: sources.SHBF_PORTAL.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },

  // UB Executive Conference Chambers
  {
    name: "Executive Multi-Point Video Conferencing Endpoint",
    category: "EQUIPMENT",
    quantity: 1,
    spaceCode: "UB-RAMAKRISHNAN",
    status: "OPERATIONAL",
    sourceId: sources.SHBF_PORTAL.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },

  // Central Library Fixed Equipment
  {
    name: "Automated RFID Self-Checkout & Return Kiosk Stations",
    category: "LIBRARY",
    quantity: 4,
    spaceCode: "UB-LIB-READING",
    status: "OPERATIONAL",
    sourceId: sources.CENTRAL_LIBRARY.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },

  // Indoor Sports Complex Fixed Equipment
  {
    name: "Synthetic Badminton Court Flooring (BWF Standard)",
    category: "SPORTS",
    quantity: 6,
    spaceCode: "SPORTS-INDOOR",
    status: "OPERATIONAL",
    sourceId: sources.SPORTS_DIRECTORATE.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
];
