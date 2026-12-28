
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    createUsage,
    getUsageHistory,
    getFefoBatches
} = require("../controllers/usageController");

// Authentication required
router.use(authMiddleware);

// Usage history
router.get("/", getUsageHistory);

// FEFO recommendation
router.get(
    "/fefo/:chemical",
    getFefoBatches
);

// Record usage
router.post(
    "/",
    roleMiddleware("lab_staff"),
    createUsage
);

module.exports = router;
