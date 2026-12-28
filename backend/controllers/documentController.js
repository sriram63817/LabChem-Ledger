
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const Document = require("../models/Document");
const Chemical = require("../models/Chemical");
const Disposal = require("../models/Disposal");
const SafetyRecord = require("../models/SafetyRecord");

const { uploadDirectory } = require("../config/uploadConfig");
const createAuditLog = require("../utils/auditLogger");

const canAccessDocument = (user, document) => {
    if (["admin", "safety_officer"].includes(user.role)) {
        return true;
    }

    if (user.role === "lab_staff") {
        return ["Disposal", "Safety"].includes(document.module);
    }

    return false;
};

const removeUploadedFile = (filePath) => {
    try {
        if (filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    } catch (error) {
        console.error("File Cleanup Error:", error.message);
    }
};

const uploadDocument = async (req, res) => {
    let uploadedFilePath = null;
    let createdDocument = null;

    const rejectUpload = (status, message) => {
        removeUploadedFile(uploadedFilePath);

        return res.status(status).json({
            success: false,
            message
        });
    };

    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a document to upload"
            });
        }

        uploadedFilePath = req.file.path;

        const {
            documentName,
            documentType,
            module,
            moduleReference
        } = req.body;

        const allowedTypes = [
            "Safety Data Sheet",
            "Disposal Document",
            "Safety Report",
            "Chemical Document",
            "Other"
        ];

        const allowedModules = [
            "Chemical",
            "Disposal",
            "Safety",
            "General"
        ];

        if (typeof documentName !== "string" || !documentName.trim()) {
            return rejectUpload(400, "Document name is required");
        }

        if (!allowedTypes.includes(documentType)) {
            return rejectUpload(400, "Invalid document type");
        }

        const selectedModule = module || "General";

        if (!allowedModules.includes(selectedModule)) {
            return rejectUpload(400, "Invalid document module");
        }

        if (selectedModule === "General" && moduleReference) {
            return rejectUpload(
                400,
                "General documents cannot have a module reference"
            );
        }

        if (
            selectedModule !== "General" &&
            (!moduleReference || !mongoose.isValidObjectId(moduleReference))
        ) {
            return rejectUpload(400, "A valid module reference is required");
        }

        if (selectedModule === "Chemical") {
            const chemical = await Chemical.findById(moduleReference);
            if (!chemical) {
                return rejectUpload(404, "Chemical record not found");
            }
        }

        if (selectedModule === "Disposal") {
            const disposal = await Disposal.findById(moduleReference);
            if (!disposal) {
                return rejectUpload(404, "Disposal record not found");
            }
        }

        if (selectedModule === "Safety") {
            const safetyRecord = await SafetyRecord.findById(moduleReference);
            if (!safetyRecord) {
                return rejectUpload(404, "Safety record not found");
            }
        }

        createdDocument = await Document.create({
            documentName: documentName.trim(),
            originalName: path.basename(req.file.originalname),
            documentType,
            module: selectedModule,
            moduleReference: moduleReference || null,
            fileName: req.file.filename,
            filePath: req.file.path,
            mimeType: req.file.mimetype,
            fileSize: req.file.size,
            uploadedBy: req.user._id
        });

        await createAuditLog({
            performedBy: req.user._id,
            action: "UPLOAD",
            module: "Document",
            description: `Uploaded document: ${createdDocument.documentName}`,
            targetId: createdDocument._id,
            ipAddress: req.ip
        });

        return res.status(201).json({
            success: true,
            message: "Document uploaded successfully",
            document: createdDocument
        });

    } catch (error) {
        if (createdDocument) {
            try {
                await Document.findByIdAndDelete(createdDocument._id);
            } catch (dbError) {
                console.error("Document Rollback Error:", dbError.message);
            }
        }

        removeUploadedFile(uploadedFilePath);

        console.error("Document Upload Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to upload document"
        });
    }
};

const getDocuments = async (req, res) => {
    try {
        const filter = { isActive: true };

        if (req.query.module) filter.module = req.query.module;
        if (req.query.documentType) filter.documentType = req.query.documentType;

        const documents = await Document.find(filter)
            .populate("uploadedBy", "name email role")
            .sort({ createdAt: -1 });

        const accessibleDocuments = documents.filter((document) =>
            canAccessDocument(req.user, document)
        );

        return res.status(200).json({
            success: true,
            count: accessibleDocuments.length,
            documents: accessibleDocuments
        });

    } catch (error) {
        console.error("Get Documents Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve documents"
        });
    }
};

const downloadDocument = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        const document = await Document.findById(id);

        if (!document || !document.isActive) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        if (!canAccessDocument(req.user, document)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to download this document"
            });
        }

        const safeFileName = path.basename(document.fileName);
        const filePath = path.resolve(uploadDirectory, safeFileName);

        if (path.dirname(filePath) !== path.resolve(uploadDirectory)) {
            return res.status(400).json({
                success: false,
                message: "Invalid file path"
            });
        }

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "Stored file is missing"
            });
        }

        return res.download(
            filePath,
            path.basename(document.originalName),
            {
                headers: {
                    "Content-Type": document.mimeType,
                    "X-Content-Type-Options": "nosniff",
                    "Cache-Control": "no-store"
                }
            }
        );

    } catch (error) {
        console.error("Document Download Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to download document"
        });
    }
};

const deactivateDocument = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID"
            });
        }

        const document = await Document.findById(id);

        if (!document || !document.isActive) {
            return res.status(404).json({
                success: false,
                message: "Active document not found"
            });
        }

        document.isActive = false;
        await document.save();

        await createAuditLog({
            performedBy: req.user._id,
            action: "DEACTIVATE",
            module: "Document",
            description: `Deactivated document: ${document.documentName}`,
            targetId: document._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Document deactivated successfully"
        });

    } catch (error) {
        console.error("Deactivate Document Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to deactivate document"
        });
    }
};

module.exports = {
    uploadDocument,
    getDocuments,
    downloadDocument,
    deactivateDocument
};
