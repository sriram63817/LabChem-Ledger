
const ChemicalBatch = require("../models/ChemicalBatch");
const Chemical = require("../models/Chemical");
const createAuditLog = require("../utils/auditLogger");

// Add New Batch
const createBatch = async (req, res) => {
    try {
        const {
            chemical,
            batchNumber,
            supplier,
            purchaseDate,
            expiryDate,
            purchasedQuantity,
            unit,
            storageLocation,
            notes
        } = req.body;

        if (
            !chemical ||
            !batchNumber ||
            !supplier ||
            !purchaseDate ||
            !expiryDate ||
            purchasedQuantity === undefined ||
            !unit ||
            !storageLocation
        ) {
            return res.status(400).json({
                success: false,
                message: "All required batch fields must be provided"
            });
        }

        const quantity = Number(purchasedQuantity);

        if (!Number.isFinite(quantity) || quantity <= 0) {
            return res.status(400).json({
                success: false,
                message: "Purchased quantity must be greater than zero"
            });
        }

        const parsedPurchaseDate = new Date(purchaseDate);
        const parsedExpiryDate = new Date(expiryDate);

        if (
            Number.isNaN(parsedPurchaseDate.getTime()) ||
            Number.isNaN(parsedExpiryDate.getTime())
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid purchase or expiry date"
            });
        }

        if (parsedExpiryDate <= parsedPurchaseDate) {
            return res.status(400).json({
                success: false,
                message: "Expiry date must be after purchase date"
            });
        }

        const validUnits = ["g", "kg", "ml", "L"];

        if (!validUnits.includes(unit)) {
            return res.status(400).json({
                success: false,
                message: "Invalid quantity unit"
            });
        }

        const chemicalRecord = await Chemical.findById(chemical);

        if (!chemicalRecord || !chemicalRecord.isActive) {
            return res.status(404).json({
                success: false,
                message: "Active chemical not found"
            });
        }

        if (chemicalRecord.unit !== unit) {
            return res.status(400).json({
                success: false,
                message: `Unit must match chemical unit (${chemicalRecord.unit})`
            });
        }

        const existingBatch = await ChemicalBatch.findOne({
            batchNumber: batchNumber.trim().toUpperCase()
        });

        if (existingBatch) {
            return res.status(409).json({
                success: false,
                message: "Batch number already exists"
            });
        }

        const batch = await ChemicalBatch.create({
            chemical,
            batchNumber,
            supplier,
            purchaseDate: parsedPurchaseDate,
            expiryDate: parsedExpiryDate,
            purchasedQuantity: quantity,
            unit,
            storageLocation,
            receivedBy: req.user._id,
            notes
        });

        await createAuditLog({
            performedBy: req.user._id,
            action: "CREATE",
            module: "BATCH",
            description: `Created batch ${batch.batchNumber}`,
            targetId: batch._id,
            ipAddress: req.ip
        });

        return res.status(201).json({
            success: true,
            message: "Chemical batch created successfully",
            batch
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Batch number already exists"
            });
        }

        console.error("Create Batch Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to create chemical batch"
        });
    }
};


// Get All Batches
const getBatches = async (req, res) => {
    try {
        const { search, status, chemical } = req.query;

        const filter = {};

        if (chemical) {
            filter.chemical = chemical;
        }

        if (status === "active") {
            filter.isActive = true;
        }

        if (status === "inactive") {
            filter.isActive = false;
        }

        if (search) {
            filter.batchNumber = {
                $regex: search,
                $options: "i"
            };
        }

        const batches = await ChemicalBatch.find(filter)
            .populate("chemical", "chemicalName chemicalCode unit")
            .populate("receivedBy", "name email")
            .sort({ expiryDate: 1 });

        return res.status(200).json({
            success: true,
            count: batches.length,
            batches
        });

    } catch (error) {
        console.error("Get Batches Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch batches"
        });
    }
};


// Get Single Batch
const getBatchById = async (req, res) => {
    try {
        const batch = await ChemicalBatch.findById(req.params.id)
            .populate("chemical", "chemicalName chemicalCode unit")
            .populate("receivedBy", "name email");

        if (!batch) {
            return res.status(404).json({
                success: false,
                message: "Batch not found"
            });
        }

        return res.status(200).json({
            success: true,
            batch
        });

    } catch (error) {
        console.error("Get Batch Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch batch"
        });
    }
};


// Update Batch Details
const updateBatch = async (req, res) => {
    try {
        const {
            supplier,
            purchaseDate,
            expiryDate,
            storageLocation,
            notes
        } = req.body;

        const batch = await ChemicalBatch.findById(req.params.id);

        if (!batch) {
            return res.status(404).json({
                success: false,
                message: "Batch not found"
            });
        }

        if (!batch.isActive) {
            return res.status(400).json({
                success: false,
                message: "Inactive batch cannot be updated"
            });
        }

        if (purchaseDate !== undefined) {
            const parsedPurchaseDate = new Date(purchaseDate);

            if (Number.isNaN(parsedPurchaseDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid purchase date"
                });
            }

            batch.purchaseDate = parsedPurchaseDate;
        }

        if (expiryDate !== undefined) {
            const parsedExpiryDate = new Date(expiryDate);

            if (Number.isNaN(parsedExpiryDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid expiry date"
                });
            }

            batch.expiryDate = parsedExpiryDate;
        }

        if (batch.expiryDate <= batch.purchaseDate) {
            return res.status(400).json({
                success: false,
                message: "Expiry date must be after purchase date"
            });
        }

        if (supplier !== undefined) batch.supplier = supplier;
        if (storageLocation !== undefined) {
            batch.storageLocation = storageLocation;
        }
        if (notes !== undefined) batch.notes = notes;

        await batch.save();

        await createAuditLog({
            performedBy: req.user._id,
            action: "UPDATE",
            module: "BATCH",
            description: `Updated batch ${batch.batchNumber}`,
            targetId: batch._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Batch updated successfully",
            batch
        });

    } catch (error) {
        console.error("Update Batch Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update batch"
        });
    }
};


// Deactivate Batch
const deactivateBatch = async (req, res) => {
    try {
        const batch = await ChemicalBatch.findById(req.params.id);

        if (!batch) {
            return res.status(404).json({
                success: false,
                message: "Batch not found"
            });
        }

        if (batch.availableBalance > 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot deactivate a batch with remaining balance"
            });
        }

        batch.isActive = false;
        await batch.save();

        await createAuditLog({
            performedBy: req.user._id,
            action: "DEACTIVATE",
            module: "BATCH",
            description: `Deactivated batch ${batch.batchNumber}`,
            targetId: batch._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Batch deactivated successfully"
        });

    } catch (error) {
        console.error("Deactivate Batch Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to deactivate batch"
        });
    }
};


module.exports = {
    createBatch,
    getBatches,
    getBatchById,
    updateBatch,
    deactivateBatch
};
