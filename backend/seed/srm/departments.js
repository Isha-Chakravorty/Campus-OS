const sources = require("./sources");

/**
 * Verified SRM KTR Academic Departments (School of Computing, Electrical Sciences, Mechanical, Bioengineering)
 */

module.exports = [
  {
    name: "Department of Computing Technologies",
    code: "CTECH",
    school: "School of Computing",
    buildingCode: "TP",
    sourceId: sources.SCHOOL_OF_COMPUTING.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "Department of Networking and Communications",
    code: "NWC",
    school: "School of Computing",
    buildingCode: "TP",
    sourceId: sources.SCHOOL_OF_COMPUTING.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "Department of Computational Intelligence",
    code: "CINT",
    school: "School of Computing",
    buildingCode: "TP",
    sourceId: sources.SCHOOL_OF_COMPUTING.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "Department of Data Science and Business Systems",
    code: "DSBS",
    school: "School of Computing",
    buildingCode: "TP",
    sourceId: sources.SCHOOL_OF_COMPUTING.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "Department of Electronics and Communication Engineering",
    code: "ECE",
    school: "School of Electrical & Electronics Engineering",
    buildingCode: "ES_BLOCK",
    sourceId: sources.CAMPUS_OVERVIEW.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "Department of Mechanical Engineering",
    code: "MECH",
    school: "School of Mechanical Engineering",
    buildingCode: "MECH_B",
    sourceId: sources.CAMPUS_OVERVIEW.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
  {
    name: "Department of Biotechnology",
    code: "BIOTECH",
    school: "School of Bioengineering",
    buildingCode: "BIO_ENG",
    sourceId: sources.CAMPUS_OVERVIEW.id,
    verificationStatus: "VERIFIED_OFFICIAL",
  },
];
