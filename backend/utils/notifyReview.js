const Notification = require("../models/Notification");
const Indication = require("../models/DisposalIndication");
const User = require("../models/User");

// Tells the Admins, and the staff member who reported it, about a review decision
module.exports = async function notifyReview(disposal, officer) {
    try {
        await disposal.populate([{ path: "chemical", select: "chemicalName" }, { path: "batch", select: "batchNumber" }]);
        const admins = await User.find({ role: "admin", isActive: true }).select("_id");
        const indication = await Indication.findOne({ convertedTo: disposal._id });
        const ids = new Set(admins.map((a) => String(a._id)));
        ids.add(String(disposal.requestedBy));
        if (indication) ids.add(String(indication.reportedBy));
        const rejected = disposal.status === "Rejected";
        const detail = `${disposal.chemical?.chemicalName || "Chemical"}, batch ${disposal.batch?.batchNumber || "-"} (${disposal.requestedQuantity} ${disposal.unit}) by ${officer.name}` +
            (disposal.reviewComments ? `. ${rejected ? "Reason" : "Comment"}: ${disposal.reviewComments}` : "");
        await Notification.insertMany([...ids].map((user) => ({
            user, detail,
            title: rejected ? "Disposal rejected" : "Disposal accepted",
            level: rejected ? "critical" : "success",
            link: `/disposal-management/${disposal._id}`
        })));
    } catch (error) {
        console.error("Notification Error:", error.message);
    }
};
