
const mongoose = require("mongoose");

const safetyRecordSchema = new mongoose.Schema(
    {
        recordType: {
            type: String,
            enum: [
                "Inspection",
                "Incident",
                "PPE Compliance",
                "Safety Training"
            ],
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        chemical: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Chemical",
            default: null
        },

        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ChemicalBatch",
            default: null
        },

        severity: {
            type: String,
            enum: ["Low", "Medium", "High", "Critical"],
            default: "Low"
        },

        location: {
            type: String,
            trim: true,
            default: ""
        },

        findings: {
            type: String,
            trim: true,
            default: ""
        },

        correctiveAction: {
            type: String,
            trim: true,
            default: ""
        },

        status: {
            type: String,
            enum: ["Open", "In Progress", "Resolved"],
            default: "Open"
        },

        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        resolvedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

safetyRecordSchema.index({ recordType: 1, createdAt: -1 });
safetyRecordSchema.index({ status: 1 });
safetyRecordSchema.index({ severity: 1 });

module.exports = mongoose.model(
    "SafetyRecord",
    safetyRecordSchema
);
