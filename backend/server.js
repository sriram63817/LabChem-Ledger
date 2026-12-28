
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config();

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const auditRoutes = require("./routes/auditRoutes");
const chemicalRoutes = require("./routes/chemicalRoutes");
const batchRoutes = require("./routes/batchRoutes");
const usageRoutes = require("./routes/usageRoutes");
const safetyRoutes = require("./routes/safetyRoutes");
const disposalRoutes = require("./routes/disposalRoutes");
const alertRoutes = require("./routes/alertRoutes");
const documentRoutes = require("./routes/documentRoutes");
const reportRoutes = require("./routes/reportRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const app = express();
const disposalIndicationRoutes = require("./routes/disposalIndicationRoutes");
const createExpiredDisposalRequests = require("./utils/expiryDisposalScheduler");

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "LabChem Ledger Backend is Running!"
    });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/audit-logs", auditRoutes);
app.use("/api/chemicals", chemicalRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/usages", usageRoutes);
app.use("/api/safety", safetyRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/disposals", disposalRoutes);
app.use("/api/disposal-indications", disposalIndicationRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/support", require("./routes/supportRoutes"));
const startServer = async () => {
    try {
        await connectDB();

        // Migrate legacy Lab Manager accounts to Lab Staff after role removal.
        await require("./models/User").updateMany({ role: "lab_manager" }, { $set: { role: "lab_staff" } });
        await createExpiredDisposalRequests();
        setInterval(createExpiredDisposalRequests, 60 * 60 * 1000);
        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log("================================");
            console.log("LabChem Ledger Backend Started");
            console.log(`Server running on port ${PORT}`);
            console.log("================================");
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
