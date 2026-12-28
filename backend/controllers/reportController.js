
const Chemical = require("../models/Chemical");
const ChemicalBatch = require("../models/ChemicalBatch");
const Usage = require("../models/Usage");
const Disposal = require("../models/Disposal");
const SafetyRecord = require("../models/SafetyRecord");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const { promisify } = require("util");
const execFile = promisify(require("child_process").execFile);
const fs = require("fs/promises");

const getDatabaseBackup = async (req, res) => {
    let tempDirectory;
    try {
        const mongoUri = process.env.MONGODB_URI;
        if (!mongoUri) return res.status(503).json({ success: false, message: "Database backup is not configured" });
        const parsed = new URL(mongoUri);
        const databaseName = decodeURIComponent(parsed.pathname.slice(1).split("/")[0]);
        if (!databaseName) return res.status(400).json({ success: false, message: "Database name is missing from the MongoDB connection string" });
        let mongoDumpPath = "mongodump";
        try { const result = await execFile("where.exe", ["mongodump"], { windowsHide: true }); mongoDumpPath = result.stdout.trim().split(/\r?\n/)[0]; }
        catch { /* Use PATH resolution on non-Windows systems. */ }
        tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "labchem-backup-"));
        const archivePath = path.join(tempDirectory, `labchem-ledger-${new Date().toISOString().replace(/[:.]/g, "-")}.archive`);
        const configPath = path.join(tempDirectory, "mongodump-config.yml");
        await fs.writeFile(configPath, `uri: ${JSON.stringify(mongoUri)}\n`, { mode: 0o600 });
        const child = spawn(mongoDumpPath, [`--config=${configPath}`, `--db=${databaseName}`, `--archive=${archivePath}`, "--gzip"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
        let stderr = "";
        child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
        const exitCode = await new Promise((resolve, reject) => { child.once("error", reject); child.once("close", resolve); });
        if (exitCode !== 0) throw new Error(stderr || `mongodump exited with ${exitCode}`);
        res.download(archivePath, path.basename(archivePath), async (downloadError) => { if (tempDirectory) await fs.rm(tempDirectory, { recursive: true, force: true }); if (downloadError && !res.headersSent) res.status(500).end(); });
    } catch (error) {
        if (tempDirectory) await fs.rm(tempDirectory, { recursive: true, force: true }).catch(() => {});
        console.error("Database Backup Error:", error.message);
        return res.status(503).json({ success: false, message: error.code === "ENOENT" ? "MongoDB Database Tools (mongodump) must be installed on the server to create a full backup" : "Unable to create database backup" });
    }
};

// Inventory Report
const getInventoryReport = async (req, res) => {
    try {
        const chemicals = await Chemical.find({
            isActive: true
        }).sort({ chemicalName: 1 });

        const inventory = await Promise.all(
            chemicals.map(async (chemical) => {
                const batches = await ChemicalBatch.find({
                    chemical: chemical._id,
                    isActive: true
                });

                const purchasedQuantity = batches.reduce(
                    (total, batch) => total + batch.purchasedQuantity,
                    0
                );

                const usedQuantity = batches.reduce(
                    (total, batch) => total + batch.usedQuantity,
                    0
                );

                const disposedQuantity = batches.reduce(
                    (total, batch) => total + batch.disposedQuantity,
                    0
                );

                const availableQuantity =
                    purchasedQuantity -
                    usedQuantity -
                    disposedQuantity;

                return {
                    chemicalName: chemical.chemicalName,
                    chemicalCode: chemical.chemicalCode,
                    category: chemical.category,
                    unit: chemical.unit,
                    purchasedQuantity,
                    usedQuantity,
                    disposedQuantity,
                    availableQuantity: Math.max(0, availableQuantity),
                    minimumStockLevel: chemical.minimumStockLevel,
                    batchCount: batches.length
                };
            })
        );

        return res.status(200).json({
            success: true,
            count: inventory.length,
            inventory
        });

    } catch (error) {
        console.error("Inventory Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate inventory report"
        });
    }
};

// Usage Report
const getUsageReport = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        const filter = {};

        if (startDate || endDate) {
            filter.usageDate = {};

            if (startDate) {
                const start = new Date(startDate);
                if (Number.isNaN(start.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date"
                    });
                }
                filter.usageDate.$gte = start;
            }

            if (endDate) {
                const end = new Date(endDate);
                if (Number.isNaN(end.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date"
                    });
                }
                end.setHours(23, 59, 59, 999);
                filter.usageDate.$lte = end;
            }
        }

        const usages = await Usage.find(filter)
            .populate("chemical", "chemicalName chemicalCode")
            .populate("batch", "batchNumber")
            .populate("usedBy", "name email")
            .sort({ usageDate: -1 });

        return res.status(200).json({
            success: true,
            count: usages.length,
            usages
        });

    } catch (error) {
        console.error("Usage Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate usage report"
        });
    }
};

// Disposal Report
const getDisposalReport = async (req, res) => {
    try {
        const { status } = req.query;

        const filter = {};

        if (status) {
            const allowedStatuses = [
                "Requested",
                "Approved",
                "Rejected",
                "Completed"
            ];

            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid disposal status"
                });
            }

            filter.status = status;
        }

        const disposals = await Disposal.find(filter)
            .populate("chemical", "chemicalName chemicalCode")
            .populate("batch", "batchNumber")
            .populate("requestedBy", "name email")
            .populate("reviewedBy", "name email")
            .populate("completedBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: disposals.length,
            disposals
        });

    } catch (error) {
        console.error("Disposal Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate disposal report"
        });
    }
};

// Safety Report
const getSafetyReport = async (req, res) => {
    try {
        const { status, severity, recordType } = req.query;

        const filter = {};

        if (status) filter.status = status;
        if (severity) filter.severity = severity;
        if (recordType) filter.recordType = recordType;

        const records = await SafetyRecord.find(filter)
            .populate("chemical", "chemicalName chemicalCode")
            .populate("batch", "batchNumber")
            .populate("reportedBy", "name email")
            .populate("assignedTo", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: records.length,
            records
        });

    } catch (error) {
        console.error("Safety Report Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate safety report"
        });
    }
};

module.exports = {
    getDatabaseBackup,
    getInventoryReport,
    getUsageReport,
    getDisposalReport,
    getSafetyReport
};
