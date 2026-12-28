
const mongoose = require("mongoose");

const SafetyRecord = require("../models/SafetyRecord");
const Chemical = require("../models/Chemical");
const ChemicalBatch = require("../models/ChemicalBatch");
const User = require("../models/User");
const createAuditLog = require("../utils/auditLogger");

const recordTypes = [
    "Inspection",
    "Incident",
    "PPE Compliance",
    "Safety Training"
];

const severities = ["Low", "Medium", "High", "Critical"];

const statuses = ["Open", "In Progress", "Resolved"];

// 1. Create Safety Record
const createSafetyRecord = async (req, res) => {
    try {
        const {
            recordType,
            title,
            description,
            chemical,
            batch,
            severity,
            location,
            findings,
            correctiveAction,
            assignedTo
        } = req.body;

        if (!recordType || !title || !description) {
            return res.status(400).json({
                success: false,
                message: "Record type, title and description are required"
            });
        }

        if (!recordTypes.includes(recordType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid safety record type"
            });
        }

        if (severity && !severities.includes(severity)) {
            return res.status(400).json({
                success: false,
                message: "Invalid severity"
            });
        }

        let chemicalRecord = null;
        let batchRecord = null;

        if (chemical) {
            if (!mongoose.isValidObjectId(chemical)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid chemical ID"
                });
            }

            chemicalRecord = await Chemical.findById(chemical);

            if (!chemicalRecord) {
                return res.status(404).json({
                    success: false,
                    message: "Chemical not found"
                });
            }
        }

        if (batch) {
            if (!mongoose.isValidObjectId(batch)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid batch ID"
                });
            }

            batchRecord = await ChemicalBatch.findById(batch);

            if (!batchRecord) {
                return res.status(404).json({
                    success: false,
                    message: "Batch not found"
                });
            }

            if (
                chemical &&
                batchRecord.chemical.toString() !== chemical
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Batch does not belong to the selected chemical"
                });
            }

            if (!chemical) {
                return res.status(400).json({
                    success: false,
                    message: "Chemical is required when selecting a batch"
                });
            }
        }

        let assignedUser = null;

        if (assignedTo) {
            if (!mongoose.isValidObjectId(assignedTo)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid assigned user ID"
                });
            }

            assignedUser = await User.findOne({
                _id: assignedTo,
                isActive: true
            });

            if (!assignedUser) {
                return res.status(404).json({
                    success: false,
                    message: "Active assigned user not found"
                });
            }
        }

        const safetyRecord = await SafetyRecord.create({
            recordType,
            title: title.trim(),
            description: description.trim(),
            chemical: chemical || null,
            batch: batch || null,
            severity: severity || "Low",
            location: location || "",
            findings: findings || "",
            correctiveAction: correctiveAction || "",
            reportedBy: req.user._id,
            assignedTo: assignedTo || null,
            status: "Open"
        });

        await createAuditLog({
            performedBy: req.user._id,
            action: "CREATE",
            module: "SAFETY",
            description: `Safety record created: ${title}`,
            targetId: safetyRecord._id,
            ipAddress: req.ip
        });

        return res.status(201).json({
            success: true,
            message: "Safety record created successfully",
            safetyRecord
        });

    } catch (error) {
        console.error("Create Safety Record Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create safety record"
        });
    }
};


// 2. Get Safety Records
const getSafetyRecords = async (req, res) => {
    try {
        const filter = {};

        if (req.query.recordType) {
            if (!recordTypes.includes(req.query.recordType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid record type filter"
                });
            }

            filter.recordType = req.query.recordType;
        }

        if (req.query.status) {
            if (!statuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status filter"
                });
            }

            filter.status = req.query.status;
        }

        if (req.query.severity) {
            if (!severities.includes(req.query.severity)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid severity filter"
                });
            }

            filter.severity = req.query.severity;
        }

        const safetyRecords = await SafetyRecord.find(filter)
            .populate("chemical", "chemicalName chemicalCode")
            .populate("batch", "batchNumber")
            .populate("reportedBy", "name email role")
            .populate("assignedTo", "name email role")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: safetyRecords.length,
            safetyRecords
        });

    } catch (error) {
        console.error("Get Safety Records Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve safety records"
        });
    }
};


// 3. Update Safety Record
const updateSafetyRecord = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid safety record ID"
            });
        }

        const record = await SafetyRecord.findById(id);

        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Safety record not found"
            });
        }

        const {
            title,
            description,
            severity,
            location,
            findings,
            correctiveAction,
            status,
            assignedTo
        } = req.body;

        if (title !== undefined) {
            if (!title.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Title cannot be empty"
                });
            }
            record.title = title.trim();
        }

        if (description !== undefined) {
            if (!description.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Description cannot be empty"
                });
            }
            record.description = description.trim();
        }

        if (severity !== undefined) {
            if (!severities.includes(severity)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid severity"
                });
            }
            record.severity = severity;
        }

        if (status !== undefined) {
            if (!statuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid safety status"
                });
            }

            record.status = status;

            if (status === "Resolved") {
                record.resolvedAt = new Date();
            } else {
                record.resolvedAt = null;
            }
        }

        if (location !== undefined) {
            record.location = location;
        }

        if (findings !== undefined) {
            record.findings = findings;
        }

        if (correctiveAction !== undefined) {
            record.correctiveAction = correctiveAction;
        }

        if (assignedTo !== undefined) {
            if (assignedTo === null || assignedTo === "") {
                record.assignedTo = null;
            } else {
                if (!mongoose.isValidObjectId(assignedTo)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid assigned user ID"
                    });
                }

                const assignedUser = await User.findOne({
                    _id: assignedTo,
                    isActive: true
                });

                if (!assignedUser) {
                    return res.status(404).json({
                        success: false,
                        message: "Active assigned user not found"
                    });
                }

                record.assignedTo = assignedTo;
            }
        }

        await record.save();

        await createAuditLog({
            performedBy: req.user._id,
            action: "UPDATE",
            module: "SAFETY",
            description: `Safety record updated: ${record.title}`,
            targetId: record._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "Safety record updated successfully",
            safetyRecord: record
        });

    } catch (error) {
        console.error("Update Safety Record Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update safety record"
        });
    }
};


module.exports = {
    createSafetyRecord,
    getSafetyRecords,
    updateSafetyRecord
};
