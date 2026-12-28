const express = require("express");
const router = express.Router();

const {
    login,
    getMe,
    logout
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.post("/login", login);

router.get("/me", authMiddleware, getMe);
router.post("/logout", authMiddleware, logout);

// Admin-only test route
router.get(
    "/admin-test",
    authMiddleware,
    roleMiddleware("admin"),
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Admin access granted",
            role: req.user.role
        });
    }
);

module.exports = router;