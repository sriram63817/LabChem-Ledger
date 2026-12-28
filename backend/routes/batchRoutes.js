
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    createBatch,
    getBatches,
    getBatchById,
    updateBatch,
    deactivateBatch
} = require("../controllers/batchController");

// All routes require login
router.use(authMiddleware);

// View batches
router.get("/", getBatches);
router.get("/:id", getBatchById);

// Admin only
router.post(
    "/",
    roleMiddleware("admin"),
    createBatch
);

router.put(
    "/:id",
    roleMiddleware("admin"),
    updateBatch
);

router.patch(
    "/:id/deactivate",
    roleMiddleware("admin"),
    deactivateBatch
);

module.exports = router;
