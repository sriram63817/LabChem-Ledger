
const AuditLog = require("../models/AuditLog");

const createAuditLog = async ({
    performedBy,
    action,
    module,
    description,
    targetId = null,
    ipAddress = null
}) => {
    try {
        await AuditLog.create({
            performedBy,
            action,
            module,
            description,
            targetId,
            ipAddress
        });
    } catch (error) {
        console.error("Audit Log Error:", error.message);
    }
};

module.exports = createAuditLog;
