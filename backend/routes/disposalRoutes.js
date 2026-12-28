
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    createDisposalRequest,
    getDisposalRequests,
    approveDisposal,
    rejectDisposal,
    completeDisposal
} = require("../controllers/disposalController");

// All routes require authentication
router.use(authMiddleware);

// View disposal requests
router.get("/", getDisposalRequests);

// Create disposal request
router.post(
    "/",
    roleMiddleware("admin"),
    createDisposalRequest
);

// Only Safety Officer can approve
router.patch(
    "/:id/approve",
    roleMiddleware("safety_officer"),
    approveDisposal
);

// Only Safety Officer can reject
router.patch(
    "/:id/reject",
    roleMiddleware("safety_officer"),
    rejectDisposal
);

// Only Safety Officer can complete disposal
router.patch(
    "/:id/complete",
    roleMiddleware("safety_officer"),
    completeDisposal
);

module.exports = router;
