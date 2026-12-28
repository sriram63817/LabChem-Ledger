
const mongoose = require("mongoose");

const chemicalSchema = new mongoose.Schema(
    {
        chemicalName: {
            type: String,
            required: true,
            trim: true
        },
        chemicalCode: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },
        formula: {
            type: String,
            trim: true,
            default: ""
        },
        casNumber: {
            type: String,
            trim: true,
            default: ""
        },
        category: {
            type: String,
            enum: [
                "Acid",
                "Base",
                "Solvent",
                "Salt",
                "Oxidizer",
                "Other"
            ],
            default: "Other"
        },
        physicalState: {
            type: String,
            enum: ["Solid", "Liquid", "Gas"],
            required: true
        },
        hazardClassification: [{
            type: String,
            trim: true
        }],
        storageRequirements: {
            type: String,
            trim: true,
            default: ""
        },
        minimumStockLevel: {
            type: Number,
            default: 0,
            min: 0
        },
        unit: {
            type: String,
            enum: ["g", "kg", "ml", "L"],
            required: true
        },
        sdsReference: {
            type: String,
            trim: true,
            default: ""
        },
        isActive: {
            type: Boolean,
            default: true
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

chemicalSchema.index({ chemicalName: 1 });
chemicalSchema.index({ category: 1 });

module.exports = mongoose.model("Chemical", chemicalSchema);
