
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
    getAlerts,
    dismissAlerts,
    getDashboardSummary
} = require("../controllers/alertController");

router.use(authMiddleware);

// Get expiry and low-stock alerts
router.get("/", getAlerts);
router.post("/dismiss", getAlerts && dismissAlerts);
// Get dashboard summary
router.get("/dashboard-summary", getDashboardSummary);

module.exports = router;
