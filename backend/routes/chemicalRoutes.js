
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const {
    createChemical,
    getChemicals,
    getChemicalById,
    updateChemical,
    deactivateChemical,
    activateChemical,
    deleteChemical
} = require("../controllers/chemicalController");

router.use(authMiddleware);

router.get("/", getChemicals);
router.get("/:id", getChemicalById);

router.post(
    "/",
    roleMiddleware("admin"),
    createChemical
);

router.put(
    "/:id",
    roleMiddleware("admin"),
    updateChemical
);

router.patch(
    "/:id/deactivate",
    roleMiddleware("admin"),
    deactivateChemical
);

router.patch("/:id/activate", roleMiddleware("admin"), activateChemical);
router.delete("/:id", roleMiddleware("admin"), deleteChemical);

module.exports = router;
