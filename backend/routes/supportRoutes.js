const router = require("express").Router();
const authMiddleware = require("../middleware/authMiddleware");
const { sendSupportRequest } = require("../controllers/supportController");

router.use(authMiddleware);
router.post("/", sendSupportRequest);

module.exports = router;
