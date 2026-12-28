
const mongoose = require("mongoose");

const usageSchema = new mongoose.Schema(
    {
        chemical: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Chemical",
            required: true
        },

        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ChemicalBatch",
            required: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 0.001
        },

        unit: {
            type: String,
            enum: ["g", "kg", "ml", "L"],
            required: true
        },

        purpose: {
            type: String,
            required: true,
            trim: true
        },

        usedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        usageDate: {
            type: Date,
            default: Date.now
        },

        notes: {
            type: String,
            trim: true,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

usageSchema.index({ chemical: 1, usageDate: -1 });
usageSchema.index({ batch: 1, usageDate: -1 });
usageSchema.index({ usedBy: 1, usageDate: -1 });

module.exports = mongoose.model("Usage", usageSchema);
