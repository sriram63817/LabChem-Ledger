const mongoose = require("mongoose");

const schema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    detail: { type: String, default: "" },
    level: { type: String, enum: ["success", "critical"], default: "success" },
    destinationPage: { type: String, default: "" }
}, { timestamps: true });

module.exports = mongoose.model("Notification", schema);
