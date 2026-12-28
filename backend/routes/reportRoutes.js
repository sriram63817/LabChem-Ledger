
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    getInventoryReport,
    getUsageReport,
    getDisposalReport,
    getSafetyReport,
    getDatabaseBackup
} = require("../controllers/reportController");

router.use(authMiddleware);

// Reports accessible to Admin only
router.use(
    roleMiddleware("admin")
);

router.get("/inventory", getInventoryReport);
router.get("/usage", getUsageReport);
router.get("/disposals", getDisposalReport);
router.get("/safety", getSafetyReport);
router.get("/backup", getDatabaseBackup);

module.exports = router;
