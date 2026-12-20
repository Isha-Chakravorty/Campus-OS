const sources = require("./sources");

/**
 * Synthetic Demo Bookings & Workflows
 * Explicitly tagged as DEMO_DATA / PROTOTYPE_SIMULATION.
 * Distinguishes real verified spaces from simulated operational bookings.
 */

module.exports = [
  {
    title: "SRM Hackathon 2026 Opening Ceremony",
    spaceCode: "TP-TURING",
    userEmail: "admin@uni.com",
    date: "2026-10-15",
    startTime: "09:00",
    endTime: "12:00",
    status: "CONFIRMED",
    expectedAttendees: 100,
    sourceId: sources.DEMO_OPERATIONAL.id,
    verificationStatus: "DEMO_DATA",
    requestDescription: "Annual student hackathon inauguration and keynote session.",
    approvalDecision: "APPROVED",
    remarks: "Approved by Campus Admin for university hackathon.",
  },
  {
    title: "Guest Lecture on Distributed Systems & Cloud",
    spaceCode: "TP-BOSE",
    userEmail: "sharma@uni.com",
    date: "2026-10-16",
    startTime: "14:00",
    endTime: "16:00",
    status: "CONFIRMED",
    expectedAttendees: 90,
    sourceId: sources.DEMO_OPERATIONAL.id,
    verificationStatus: "DEMO_DATA",
    requestDescription: "Distinguished seminar series organized by Department of Computing Technologies.",
    approvalDecision: "APPROVED",
    remarks: "Faculty request verified and space booked.",
  },
  {
    title: "Robotics Club Technical Hands-on Workshop",
    spaceCode: "CRC-VISHVESHVARAYA",
    userEmail: "cse3a1@uni.com",
    date: "2026-10-18",
    startTime: "10:00",
    endTime: "13:00",
    status: "PENDING",
    expectedAttendees: 60,
    sourceId: sources.DEMO_OPERATIONAL.id,
    verificationStatus: "DEMO_DATA",
    requestDescription: "Student technical club interactive workshop on embedded microcontrollers.",
    approvalDecision: null, // Still pending
    remarks: null,
  },
];
