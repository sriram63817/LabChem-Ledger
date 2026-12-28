
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    getUsers,
    createUser,
    updateUserRole,
    updateUserProfile,
    deactivateUser,
    activateUser,
    deleteUser
} = require("../controllers/userController");

router.use(authMiddleware);
router.use(roleMiddleware("admin"));

router.get("/", getUsers);
router.post("/", createUser);
router.patch("/:id/role", updateUserRole);
router.patch("/:id/profile", updateUserProfile);
router.patch("/:id/deactivate", deactivateUser);

router.patch("/:id/activate", activateUser);
router.delete("/:id", deleteUser);

module.exports = router;
