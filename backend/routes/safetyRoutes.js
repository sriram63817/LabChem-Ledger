
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    createSafetyRecord,
    getSafetyRecords,
    updateSafetyRecord
} = require("../controllers/safetyController");

router.use(authMiddleware);

// All authenticated users can view safety records
router.get("/", getSafetyRecords);

// Only Safety Officer can create records
router.post(
    "/",
    roleMiddleware("safety_officer"),
    createSafetyRecord
);

// Only Safety Officer can update records
router.put(
    "/:id",
    roleMiddleware("safety_officer"),
    updateSafetyRecord
);

module.exports = router;
