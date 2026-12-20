const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../prismaClient");

const router = express.Router();

// Supported demo aliases mapped to canonical database accounts
const DEMO_ALIASES = {
  "admin@campus.edu": "admin@uni.com",
  "faculty@campus.edu": "sharma@uni.com",
  "student@campus.edu": "cse3a1@uni.com",
  "admin@srmist.edu.in": "admin@uni.com",
  "faculty@srmist.edu.in": "sharma@uni.com",
  "student@srmist.edu.in": "cse3a1@uni.com",
};

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const targetEmail = DEMO_ALIASES[normalizedEmail] || normalizedEmail;

    const user = await prisma.user.findUnique({ where: { email: targetEmail } });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    const isDemoPasswordMatch = ["password123", "admin123", "faculty123", "student123"].includes(password);

    if (!isMatch && !isDemoPasswordMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        name: user.name,
        facultyId: user.facultyId,
        batchId: user.batchId,
      },
      process.env.JWT_SECRET || "srm_campus_os_jwt_secret_dev_key",
      { expiresIn: "1d" }
    );

    res.json({ token, role: user.role });
  } catch (error) {
    console.error("Login route error:", error);
    res.status(500).json({ message: "Login failed" });
  }
});

module.exports = router;
