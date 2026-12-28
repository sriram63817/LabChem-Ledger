const router = require("express").Router();
const authMiddleware = require("../middleware/authMiddleware");
const Chemical = require("../models/Chemical");
const Batch = require("../models/ChemicalBatch");
const Disposal = require("../models/Disposal");
const Safety = require("../models/SafetyRecord");
const AuditLog = require("../models/AuditLog");
const Usage = require("../models/Usage");

router.get("/", authMiddleware, async (req, res) => {
    try {
        const now = new Date();
        const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        const own = req.user.role === "admin" ? {} : { performedBy: req.user._id };
        const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

        const [chemicals, expiring, expired, pendingCount, pendingDisposals, safety, activity,
            categoryAnalytics, monthlyUsage, stockPurchases, stockUsage, stockDisposals] = await Promise.all([
            Chemical.countDocuments({ isActive: true }),
            Batch.countDocuments({ isActive: true, expiryDate: { $gte: now, $lte: soon } }),
            Batch.countDocuments({ isActive: true, expiryDate: { $lt: now } }),
            Disposal.countDocuments({ status: "Requested" }),
            Disposal.find({ status: "Requested" }).populate("chemical", "chemicalName chemicalCode unit").populate("batch", "batchNumber").populate("requestedBy", "name").sort({ createdAt: -1 }).limit(8),
            Safety.countDocuments({ status: { $ne: "Resolved" } }),
            AuditLog.find(own).populate("performedBy", "name").sort({ createdAt: -1 }).limit(8),
            Chemical.aggregate([
                { $match: { isActive: true } },
                { $group: { _id: "$category", count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            Usage.aggregate([
                { $match: { usageDate: { $gte: twelveMonthsAgo } } },
                { $group: { _id: { year: { $year: "$usageDate" }, month: { $month: "$usageDate" }, unit: "$unit" }, quantity: { $sum: "$quantity" } } },
                { $sort: { "_id.year": 1, "_id.month": 1 } }
            ]),
            Batch.aggregate([
                { $match: { purchaseDate: { $gte: twelveMonthsAgo } } },
                { $group: { _id: { year: { $year: "$purchaseDate" }, month: { $month: "$purchaseDate" }, unit: "$unit" }, quantity: { $sum: "$purchasedQuantity" } } }
            ]),
            Usage.aggregate([
                { $match: { usageDate: { $gte: twelveMonthsAgo } } },
                { $group: { _id: { year: { $year: "$usageDate" }, month: { $month: "$usageDate" }, unit: "$unit" }, quantity: { $sum: "$quantity" } } }
            ]),
            Disposal.aggregate([
                { $match: { status: "Completed", completedAt: { $gte: twelveMonthsAgo } } },
                { $group: { _id: { year: { $year: "$completedAt" }, month: { $month: "$completedAt" }, unit: "$unit" }, quantity: { $sum: "$requestedQuantity" } } }
            ])
        ]);

        const months = [];
        for (let offset = 11; offset >= 0; offset -= 1) {
            const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
            months.push({
                key: `${date.getFullYear()}-${date.getMonth() + 1}`,
                month: date.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
                year: date.getFullYear(),
                monthNumber: date.getMonth() + 1
            });
        }

        const monthlyUsageChart = months.map((month) => {
            const quantities = monthlyUsageRows(monthlyUsage, month);
            return { month: month.month, quantities };
        });

        const stockTrend = months.flatMap((month) => {
            const units = ["g", "kg", "ml", "L"];
            return units.map((unit) => ({
                month: month.month,
                unit,
                purchased: sumGroup(stockPurchases, month, unit),
                used: sumGroup(stockUsage, month, unit),
                disposed: sumGroup(stockDisposals, month, unit)
            }));
        });

        res.json({
            success: true,
            stats: { chemicals, expiring, expired, pending: pendingCount, safety },
            activity,
            categoryAnalytics: categoryAnalytics.map((item) => ({ category: item._id || "Other", count: item.count })),
            monthlyUsage: monthlyUsageChart,
            stockTrend,
            pendingDisposals
        });
    } catch (error) {
        console.error("Dashboard error:", error);
        res.status(500).json({ success: false, message: "Unable to load dashboard" });
    }
});

function monthlyUsageRows(rows, month) {
    return rows
        .filter((row) => row._id.year === month.year && row._id.month === month.monthNumber)
        .map((row) => ({ unit: row._id.unit, quantity: row.quantity }));
}

function sumGroup(rows, month, unit) {
    return rows
        .filter((row) => row._id.year === month.year && row._id.month === month.monthNumber && row._id.unit === unit)
        .reduce((total, row) => total + row.quantity, 0);
}

module.exports = router;
