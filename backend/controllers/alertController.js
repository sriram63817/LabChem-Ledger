
const Chemical = require("../models/Chemical");
const ChemicalBatch = require("../models/ChemicalBatch");

const User = require("../models/User");

const dismissAlerts = async (req, res) => {
    try {
        const keys = Array.isArray(req.body.keys) ? req.body.keys.filter((k) => typeof k === "string").slice(0, 500) : [];
        await User.updateOne({ _id: req.user._id }, { $addToSet: { dismissedAlerts: { $each: keys } } });
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to clear alerts" });
    }
};

// Get all laboratory alerts
const getAlerts = async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const next30Days = new Date(today);
        next30Days.setDate(next30Days.getDate() + 30);

        // Expired batches
        const expiredBatches = await ChemicalBatch.find({
            isActive: true,
            expiryDate: { $lt: today }
        })
            .populate("chemical", "chemicalName chemicalCode")
            .sort({ expiryDate: 1 });

        // Batches expiring within 30 days
        const expiringBatches = await ChemicalBatch.find({
            isActive: true,
            expiryDate: {
                $gte: today,
                $lte: next30Days
            }
        })
            .populate("chemical", "chemicalName chemicalCode")
            .sort({ expiryDate: 1 });

        // Active chemicals
        const chemicals = await Chemical.find({
            isActive: true
        });

        const lowStockAlerts = [];

        for (const chemical of chemicals) {
            // Count only valid, usable batches
            const batches = await ChemicalBatch.find({
                chemical: chemical._id,
                isActive: true,
                expiryDate: { $gte: today },
                purchaseDate: { $lte: new Date() }
            });

            const availableStock = batches.reduce(
                (total, batch) => {
                    return total +
                        Math.max(
                            0,
                            batch.purchasedQuantity -
                            batch.usedQuantity -
                            batch.disposedQuantity
                        );
                },
                0
            );

            if (
                availableStock < chemical.minimumStockLevel
            ) {
                lowStockAlerts.push({
                    chemical: {
                        _id: chemical._id,
                        chemicalName: chemical.chemicalName,
                        chemicalCode: chemical.chemicalCode
                    },
                    availableStock,
                    minimumStockLevel: chemical.minimumStockLevel,
                    unit: chemical.unit,
                    message: "Chemical stock is below minimum level"
                });
            }
        }

        // Alerts cleared by this user stay hidden while the condition lasts
        const keyed = (prefix, item, id) => ({ ...(item.toJSON ? item.toJSON() : item), alertKey: `${prefix}-${id}` });
        const all = [
            expiredBatches.map((b) => keyed("expired", b, b._id)),
            expiringBatches.map((b) => keyed("expiring", b, b._id)),
            lowStockAlerts.map((a) => keyed("stock", a, a.chemical._id))
        ];
        const activeKeys = new Set(all.flat().map((a) => a.alertKey));
        const dismissed = new Set(req.user.dismissedAlerts || []);
        const resolved = [...dismissed].filter((k) => !activeKeys.has(k));
        if (resolved.length) {
            await User.updateOne({ _id: req.user._id }, { $pull: { dismissedAlerts: { $in: resolved } } });
        }
        const [expired, expiring, lowStock] = all.map((list) => list.filter((a) => !dismissed.has(a.alertKey)));

        return res.status(200).json({
            success: true,
            summary: {
                expiredCount: expired.length,
                expiringSoonCount: expiring.length,
                lowStockCount: lowStock.length
            },
            alerts: {
                expiredBatches: expired,
                expiringBatches: expiring,
                lowStockAlerts: lowStock
            }
        });

    } catch (error) {
        console.error("Get Alerts Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve laboratory alerts"
        });
    }
};

// Dashboard Summary
const getDashboardSummary = async (req, res) => {
    try {
        const [
            totalChemicals,
            totalBatches,
            totalUsages,
            totalDisposals,
            totalSafetyRecords,
            totalDocuments
        ] = await Promise.all([
            Chemical.countDocuments({ isActive: true }),
            ChemicalBatch.countDocuments({ isActive: true }),
            require("../models/Usage").countDocuments(),
            require("../models/Disposal").countDocuments(),
            require("../models/SafetyRecord").countDocuments(),
            require("../models/Document").countDocuments({ isActive: true })
        ]);

        return res.status(200).json({
            success: true,
            summary: {
                totalChemicals,
                totalBatches,
                totalUsages,
                totalDisposals,
                totalSafetyRecords,
                totalDocuments
            }
        });

    } catch (error) {
        console.error("Dashboard Summary Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve dashboard summary"
        });
    }
};

module.exports = {
    getAlerts,
    dismissAlerts,
    getDashboardSummary
};
