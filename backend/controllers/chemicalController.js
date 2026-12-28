const Chemical = require("../models/Chemical");
const createAuditLog = require("../utils/auditLogger");
const mongoose = require("mongoose");

const createChemical = async (req, res) => {
    try {
        const {
            chemicalName,
            chemicalCode,
            formula,
            casNumber,
            category,
            physicalState,
            hazardClassification,
            storageRequirements,
            minimumStockLevel,
            unit,
            sdsReference
        } = req.body;

        if (!chemicalName || !chemicalCode || !physicalState || !unit) {
            return res.status(400).json({
                success: false,
                message: "Chemical name, code, physical state and unit are required"
            });
        }

        const existing = await Chemical.findOne({
            chemicalCode: chemicalCode.trim().toUpperCase()
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                message: "Chemical code already exists"
            });
        }

        // Optional first batch: check it before anything is saved
        const Batch = require("../models/ChemicalBatch");
        const first = req.body.batch;
        if (first) {
            const draft = new Batch({ ...first, chemical: new Chemical()._id, unit, receivedBy: req.user._id });
            const invalid = draft.validateSync();
            if (invalid) {
                return res.status(400).json({ success: false, message: "Complete all batch fields with valid values" });
            }
            if (draft.expiryDate <= draft.purchaseDate) {
                return res.status(400).json({ success: false, message: "Expiry date must be after purchase date" });
            }
            if (await Batch.exists({ batchNumber: draft.batchNumber })) {
                return res.status(409).json({ success: false, message: "Batch number already exists" });
            }
        }

        const chemical = await Chemical.create({
            chemicalName,
            chemicalCode,
            formula,
            casNumber,
            category,
            physicalState,
            hazardClassification,
            storageRequirements,
            minimumStockLevel,
            unit,
            sdsReference,
            createdBy: req.user._id
        });

        if (first) {
            try {
                const batch = await Batch.create({
                    batchNumber: first.batchNumber, supplier: first.supplier,
                    purchaseDate: first.purchaseDate, expiryDate: first.expiryDate,
                    purchasedQuantity: first.purchasedQuantity, storageLocation: first.storageLocation,
                    chemical: chemical._id, unit, receivedBy: req.user._id
                });
                await createAuditLog({ performedBy: req.user._id, action: "CREATE", module: "BATCH",
                    description: `Created batch ${batch.batchNumber}`, targetId: batch._id, ipAddress: req.ip });
            } catch (error) {
                await chemical.deleteOne();
                throw error;
            }
        }

        await createAuditLog({
            performedBy: req.user._id,
            action: "CREATE",
            module: "CHEMICAL",
            description: `Created chemical ${chemical.chemicalName}`,
            targetId: chemical._id,
            ipAddress: req.ip
        });

        return res.status(201).json({
            success: true,
            message: "Chemical created successfully",
            chemical
        });

    } catch (error) {
        console.error("Create Chemical Error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to create chemical"
        });
    }
};

const getChemicals = async (req, res) => {
    try {
        const { search, category, status } = req.query;

        const filter = {};

        if (search) {
            filter.$or = [
                { chemicalName: { $regex: search, $options: "i" } },
                { chemicalCode: { $regex: search, $options: "i" } },
                { formula: { $regex: search, $options: "i" } }
            ];
        }

        if (category) filter.category = category;

        if (status === "active") filter.isActive = true;
        if (status === "inactive") filter.isActive = false;

        const chemicals = await Chemical.find(filter)
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: chemicals.length,
            chemicals
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to fetch chemicals"
        });
    }
};

const getChemicalById = async (req, res) => {
    try {
        const chemical = await Chemical.findById(req.params.id)
            .populate("createdBy", "name email");

        if (!chemical) {
            return res.status(404).json({
                success: false,
                message: "Chemical not found"
            });
        }

        return res.status(200).json({
            success: true,
            chemical
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: "Invalid chemical ID"
        });
    }
};

const updateChemical = async (req, res) => {
    try {
        const allowedFields = [
            "chemicalName",
            "formula",
            "casNumber",
            "category",
            "physicalState",
            "hazardClassification",
            "storageRequirements",
            "minimumStockLevel",
            "unit",
            "sdsReference"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided"
            });
        }

        const chemical = await Chemical.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!chemical) {
            return res.status(404).json({
                success: false,
                message: "Chemical not found"
            });
        }

        await createAuditLog({
            performedBy: req.user._id,
            action: "UPDATE",
            module: "CHEMICAL",
            description: `Updated chemical ${chemical.chemicalName}`,
            targetId: chemical._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Chemical updated successfully",
            chemical
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: "Unable to update chemical"
        });
    }
};

const deactivateChemical = async (req, res) => {
    try {
        const chemical = await Chemical.findById(req.params.id);

        if (!chemical) {
            return res.status(404).json({
                success: false,
                message: "Chemical not found"
            });
        }

        if (!chemical.isActive) {
            return res.status(400).json({
                success: false,
                message: "Chemical is already inactive"
            });
        }

        chemical.isActive = false;
        await chemical.save();

        await createAuditLog({
            performedBy: req.user._id,
            action: "DEACTIVATE",
            module: "CHEMICAL",
            description: `Deactivated chemical ${chemical.chemicalName}`,
            targetId: chemical._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Chemical deactivated successfully"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to deactivate chemical"
        });
    }
};

const activateChemical = async (req, res) => {
    try {
        const chemical = await Chemical.findByIdAndUpdate(req.params.id, { isActive: true }, { new: true });
        if (!chemical) return res.status(404).json({ success: false, message: "Chemical not found" });
        await createAuditLog({ performedBy: req.user._id, action: "ACTIVATE", module: "CHEMICAL",
            description: `Activated chemical ${chemical.chemicalName}`, targetId: chemical._id, ipAddress: req.ip });
        return res.json({ success: true, message: "Chemical activated successfully" });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to activate chemical" });
    }
};

const deleteChemical = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid chemical ID" });
        }

        const chemical = await Chemical.findById(req.params.id);
        if (!chemical) {
            return res.status(404).json({ success: false, message: "Chemical not found" });
        }

        const Batch = require("../models/ChemicalBatch");
        const Usage = require("../models/Usage");
        const Disposal = require("../models/Disposal");
        const SafetyRecord = require("../models/SafetyRecord");
        const DisposalIndication = require("../models/DisposalIndication");
        const Document = require("../models/Document");

        const batches = await Batch.find({ chemical: chemical._id }).select("_id");
        const batchIds = batches.map((batch) => batch._id);

        const disposals = await Disposal.find({ chemical: chemical._id }).select("_id");
        const disposalIds = disposals.map((item) => item._id);

        const safetyRecords = await SafetyRecord.find({ chemical: chemical._id }).select("_id");
        const safetyIds = safetyRecords.map((item) => item._id);

        const linkedDocumentFilter = {
            $or: [
                { module: "Chemical", moduleReference: chemical._id },
                { moduleReference: { $in: [...batchIds, ...disposalIds, ...safetyIds] } }
            ]
        };

        const linkedDocuments = await Document.find(linkedDocumentFilter);

        await Promise.all([
            Usage.deleteMany({ $or: [{ chemical: chemical._id }, { batch: { $in: batchIds } }] }),
            Disposal.deleteMany({ $or: [{ chemical: chemical._id }, { batch: { $in: batchIds } }] }),
            DisposalIndication.deleteMany({ $or: [{ chemical: chemical._id }, { batch: { $in: batchIds } }] }),
            SafetyRecord.deleteMany({ $or: [{ chemical: chemical._id }, { batch: { $in: batchIds } }] }),
            Document.deleteMany(linkedDocumentFilter),
            Batch.deleteMany({ chemical: chemical._id })
        ]);

        await chemical.deleteOne();

        const fs = require("fs");
        const path = require("path");
        for (const document of linkedDocuments) {
            if (!document.filePath) continue;
            const absolutePath = path.isAbsolute(document.filePath)
                ? document.filePath
                : path.resolve(__dirname, "..", document.filePath);
            try { fs.unlinkSync(absolutePath); } catch (error) { if (error.code !== "ENOENT") console.error("Delete linked document file:", error.message); }
        }

        await createAuditLog({
            performedBy: req.user._id,
            action: "DELETE",
            module: "CHEMICAL",
            description: `Deleted chemical ${chemical.chemicalName} and its linked records`,
            targetId: chemical._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Chemical and all linked records deleted successfully"
        });
    } catch (error) {
        console.error("Delete Chemical Error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to delete chemical" });
    }
};

module.exports = {
    activateChemical,
    createChemical,
    getChemicals,
    getChemicalById,
    updateChemical,
    deactivateChemical,
    deleteChemical
};
