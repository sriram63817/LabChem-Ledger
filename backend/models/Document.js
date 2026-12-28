
const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
    {
        documentName: {
            type: String,
            required: true,
            trim: true
        },

        originalName: {
            type: String,
            required: true,
            trim: true
        },

        documentType: {
            type: String,
            enum: [
                "Safety Data Sheet",
                "Disposal Document",
                "Safety Report",
                "Chemical Document",
                "Other"
            ],
            required: true
        },

        module: {
            type: String,
            enum: [
                "Chemical",
                "Disposal",
                "Safety",
                "General"
            ],
            default: "General"
        },

        moduleReference: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        },

        fileName: {
            type: String,
            required: true,
            unique: true
        },

        filePath: {
            type: String,
            required: true
        },

        mimeType: {
            type: String,
            required: true
        },

        fileSize: {
            type: Number,
            required: true,
            min: 1
        },

        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

documentSchema.index({ documentType: 1 });
documentSchema.index({ module: 1 });
documentSchema.index({ uploadedBy: 1 });

module.exports = mongoose.model("Document", documentSchema);
