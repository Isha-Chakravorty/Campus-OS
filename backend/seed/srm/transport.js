const sources = require("./sources");

/**
 * Verified SRM KTR Campus Transportation Resources
 * Documented from official campus life & transport pages.
 */

module.exports = [
  {
    name: "SRMIST Inter-Campus Electric Shuttle Fleet",
    category: "TRANSPORT",
    type: "ELECTRIC_GOLF_CAR",
    fleetSize: 15,
    operatingArea: "Main Campus Internal Roads (Tech Park to Auditorium & Medical Block)",
    description: "Electric carts / golf cars designated for eco-friendly internal transport for students, staff, and visitors.",
    sourceId: sources.TRANSPORT_OFFICE.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "SRMIST University Bus Fleet (Chennai Commuter Service)",
    category: "TRANSPORT",
    type: "COMMUTER_BUS",
    fleetSize: 120,
    operatingArea: "Greater Chennai Metropolitan Area & Kanchipuram Routes to KTR",
    description: "Extensive fleet of AC and Non-AC university commuter buses equipped with RFID Vehicle Management System (VMS).",
    sourceId: sources.TRANSPORT_OFFICE.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
];
