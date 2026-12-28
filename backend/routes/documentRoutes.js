
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const { upload } = require("../config/uploadConfig");
const validateUploadedFile = require("../middleware/validateUploadedFile");

const {
    uploadDocument,
    getDocuments,
    downloadDocument,
    deactivateDocument
} = require("../controllers/documentController");

router.use(authMiddleware);

router.get("/", getDocuments);
router.get("/:id/download", downloadDocument);

router.post(
    "/",
    roleMiddleware("admin", "safety_officer"),
    upload.single("document"),
    validateUploadedFile,
    uploadDocument
);

router.patch(
    "/:id/deactivate",
    roleMiddleware("admin"),
    deactivateDocument
);

module.exports = router;
