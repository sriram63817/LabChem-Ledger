
const mongoose = require("mongoose");

const chemicalBatchSchema = new mongoose.Schema(
    {
        chemical: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Chemical",
            required: true
        },

        batchNumber: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },

        supplier: {
            type: String,
            required: true,
            trim: true
        },

        purchaseDate: {
            type: Date,
            required: true
        },

        expiryDate: {
            type: Date,
            required: true
        },

        purchasedQuantity: {
            type: Number,
            required: true,
            min: 0.001
        },

        usedQuantity: {
            type: Number,
            default: 0,
            min: 0
        },

        disposedQuantity: {
            type: Number,
            default: 0,
            min: 0
        },

        unit: {
            type: String,
            enum: ["g", "kg", "ml", "L"],
            required: true
        },

        storageLocation: {
            type: String,
            required: true,
            trim: true
        },

        receivedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        notes: {
            type: String,
            trim: true,
            default: ""
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true }
    }
);

// Automatic available balance
chemicalBatchSchema.virtual("availableBalance").get(function () {
    return Math.max(
        0,
        this.purchasedQuantity -
        this.usedQuantity -
        this.disposedQuantity
    );
});

// Expiry status
chemicalBatchSchema.virtual("isExpired").get(function () {
    return this.expiryDate < new Date();
});

// Batch indexes
chemicalBatchSchema.index({ chemical: 1, expiryDate: 1 });
chemicalBatchSchema.index({ batchNumber: 1 });

module.exports = mongoose.model(
    "ChemicalBatch",
    chemicalBatchSchema
);
