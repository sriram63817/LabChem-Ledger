
const AuditLog = require("../models/AuditLog");

const getAuditLogs = async (req, res) => {
    try {
        const logs = await AuditLog.find()
            .populate("performedBy", "name email role")
            .sort({ createdAt: -1 })
            .limit(2000);

        return res.status(200).json({
            success: true,
            count: logs.length,
            logs
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to fetch audit logs"
        });
    }
};

module.exports = { getAuditLogs };
