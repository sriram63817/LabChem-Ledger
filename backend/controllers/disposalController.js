
const mongoose = require("mongoose");

const Disposal = require("../models/Disposal");
const Chemical = require("../models/Chemical");
const ChemicalBatch = require("../models/ChemicalBatch");
const createAuditLog = require("../utils/auditLogger");
const notifyReview = require("../utils/notifyReview");
const Indication = require("../models/DisposalIndication");

// 1. Create Disposal Request
const createDisposalRequest = async (req, res) => {
    try {
        const {
            chemical,
            batch,
            requestedQuantity,
            unit,
            reason,
            hazardNotes
        } = req.body;

        if (
            !chemical ||
            !batch ||
            !requestedQuantity ||
            !unit ||
            !reason
        ) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided"
            });
        }

        if (
            !mongoose.isValidObjectId(chemical) ||
            !mongoose.isValidObjectId(batch)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid chemical or batch ID"
            });
        }

        const quantity = Number(requestedQuantity);

        if (!Number.isFinite(quantity) || quantity <= 0) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid disposal quantity"
            });
        }

        const chemicalRecord = await Chemical.findOne({
            _id: chemical,
            isActive: true
        });

        if (!chemicalRecord) {
            return res.status(404).json({
                success: false,
                message: "Active chemical not found"
            });
        }

        const batchRecord = await ChemicalBatch.findOne({
            _id: batch,
            chemical: chemical,
            isActive: true
        });

        if (!batchRecord) {
            return res.status(404).json({
                success: false,
                message: "Active chemical batch not found"
            });
        }

        if (
            !["g", "kg", "ml", "L"].includes(unit) ||
            unit !== batchRecord.unit ||
            unit !== chemicalRecord.unit
        ) {
            return res.status(400).json({
                success: false,
                message: "Chemical, batch and disposal units must match"
            });
        }

        const availableBalance =
            batchRecord.purchasedQuantity -
            batchRecord.usedQuantity -
            batchRecord.disposedQuantity;

        if (quantity > availableBalance) {
            return res.status(400).json({
                success: false,
                message: `Insufficient balance. Available: ${Math.max(0, availableBalance)} ${unit}`
            });
        }

        const disposal = await Disposal.create({
            chemical,
            batch,
            requestedQuantity: quantity,
            unit,
            reason: reason.trim(),
            hazardNotes: hazardNotes || "",
            requestedBy: req.user._id,
            status: "Requested"
        });

        if (mongoose.isValidObjectId(req.body.indicationId)) {
            await Indication.updateOne(
                { _id: req.body.indicationId, status: "Pending", chemical, batch },
                { status: "Converted", convertedTo: disposal._id }
            );
        }

        await createAuditLog({
            performedBy: req.user._id,
            action: "CREATE",
            module: "DISPOSAL",
            description: `Disposal request created for ${quantity} ${unit}`,
            targetId: disposal._id,
            ipAddress: req.ip
        });

        return res.status(201).json({
            success: true,
            message: "Disposal request created successfully",
            disposal
        });

    } catch (error) {
        console.error("Create Disposal Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create disposal request"
        });
    }
};


// 2. Get Disposal Requests
const getDisposalRequests = async (req, res) => {
    try {
        const filter = {};
        if (req.user.role === "lab_staff") return res.status(200).json({ success: true, count: 0, disposals: [] });
        if (req.query.status) filter.status = req.query.status;
        if (req.query.search) {
            const term = String(req.query.search).trim();
            const Chemical = require("../models/Chemical");
            const ChemicalBatch = require("../models/ChemicalBatch");
            const [chemicals, batches] = await Promise.all([
                Chemical.find({ chemicalName: { $regex: term, $options: "i" } }).select("_id"),
                ChemicalBatch.find({ batchNumber: { $regex: term, $options: "i" } }).select("_id")
            ]);
            filter.$or = [
                { chemical: { $in: chemicals.map(x => x._id) } },
                { batch: { $in: batches.map(x => x._id) } },
                { reason: { $regex: term, $options: "i" } }
            ];
        }

        if (req.query.status) {
            const allowedStatuses = [
                "Requested",
                "Approved",
                "Rejected",
                "Completed"
            ];

            if (!allowedStatuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid disposal status"
                });
            }

            filter.status = req.query.status;
        }

        const disposals = await Disposal.find(filter)
            .populate("chemical", "chemicalName chemicalCode")
            .populate("batch", "batchNumber expiryDate")
            .populate("requestedBy", "name email role")
            .populate("reviewedBy", "name email")
            .populate("completedBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: disposals.length,
            disposals
        });

    } catch (error) {
        console.error("Get Disposal Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve disposal requests"
        });
    }
};


// 3. Approve Disposal Request
const approveDisposal = async (req, res) => {
    try {
        const { id } = req.params;
        const { reviewComments } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid disposal request ID"
            });
        }

        const disposal = await Disposal.findById(id);

        if (!disposal) {
            return res.status(404).json({
                success: false,
                message: "Disposal request not found"
            });
        }

        if (disposal.requestedBy.toString() === req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "You cannot approve your own disposal request"
            });
        }

        if (disposal.status !== "Requested") {
            return res.status(400).json({
                success: false,
                message: "Only requested disposals can be approved"
            });
        }

        const batch = await ChemicalBatch.findById(disposal.batch);

        if (!batch || !batch.isActive) {
            return res.status(404).json({
                success: false,
                message: "Active chemical batch not found"
            });
        }

        const availableBalance =
            batch.purchasedQuantity -
            batch.usedQuantity -
            batch.disposedQuantity;

        if (disposal.requestedQuantity > availableBalance) {
            return res.status(409).json({
                success: false,
                message: "Insufficient stock balance for this disposal request"
            });
        }

        const updatedDisposal = await Disposal.findOneAndUpdate(
            {
                _id: id,
                status: "Requested",
                requestedBy: { $ne: req.user._id }
            },
            {
                $set: {
                    status: "Approved",
                    reviewedBy: req.user._id,
                    reviewedAt: new Date(),
                    reviewComments: reviewComments || ""
                }
            },
            { new: true }
        );

        if (!updatedDisposal) {
            return res.status(409).json({
                success: false,
                message: "Request was already reviewed. Refresh and try again."
            });
        }

        await createAuditLog({
            performedBy: req.user._id,
            action: "APPROVE",
            module: "DISPOSAL",
            description: "Disposal request approved",
            targetId: disposal._id,
            ipAddress: req.ip
        });

        await notifyReview(updatedDisposal, req.user);

        return res.status(200).json({
            success: true,
            message: "Disposal request approved",
            disposal: updatedDisposal
        });

    } catch (error) {
        console.error("Approve Disposal Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to approve disposal request"
        });
    }
};


// 4. Reject Disposal Request
const rejectDisposal = async (req, res) => {
    try {
        const { id } = req.params;
        const { reviewComments } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid disposal request ID"
            });
        }

        if (!reviewComments || !reviewComments.trim()) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required"
            });
        }

        const disposal = await Disposal.findOne({
            _id: id,
            status: "Requested",
            requestedBy: { $ne: req.user._id }
        });

        if (!disposal) {
            return res.status(404).json({
                success: false,
                message: "Pending disposal request not found"
            });
        }

        const updatedDisposal = await Disposal.findOneAndUpdate(
            {
                _id: id,
                status: "Requested",
                requestedBy: { $ne: req.user._id }
            },
            {
                $set: {
                    status: "Rejected",
                    reviewedBy: req.user._id,
                    reviewedAt: new Date(),
                    reviewComments: reviewComments.trim()
                }
            },
            { new: true }
        );

        if (!updatedDisposal) {
            return res.status(409).json({
                success: false,
                message: "Request was already reviewed"
            });
        }

        await createAuditLog({
            performedBy: req.user._id,
            action: "REJECT",
            module: "DISPOSAL",
            description: "Disposal request rejected",
            targetId: disposal._id,
            ipAddress: req.ip
        });

        await notifyReview(updatedDisposal, req.user);

        return res.status(200).json({
            success: true,
            message: "Disposal request rejected",
            disposal: updatedDisposal
        });

    } catch (error) {
        console.error("Reject Disposal Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to reject disposal request"
        });
    }
};


// 5. Complete Disposal
const completeDisposal = async (req, res) => {
    try {
        const { id } = req.params;
        const { disposalMethod } = req.body;
        if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success:false, message:"Invalid disposal request ID" });
        if (!disposalMethod || !disposalMethod.trim()) return res.status(400).json({ success:false, message:"Disposal method is required" });
        const disposal = await Disposal.findOne({ _id:id, status:"Approved" });
        if (!disposal) return res.status(404).json({ success:false, message:"Only approved disposal requests can be completed" });
        const batch = await ChemicalBatch.findOneAndUpdate({
            _id: disposal.batch, isActive:true,
            $expr: { $gte: [ { $subtract: ["$purchasedQuantity", { $add:["$usedQuantity","$disposedQuantity"] }] }, disposal.requestedQuantity ] }
        }, { $inc:{ disposedQuantity:disposal.requestedQuantity } }, { new:true });
        if (!batch) return res.status(409).json({ success:false, message:"Insufficient batch balance or batch is inactive" });
        const completed = await Disposal.findOneAndUpdate({ _id:id, status:"Approved" }, { $set:{ status:"Completed", completedBy:req.user._id, completedAt:new Date(), disposalMethod:disposalMethod.trim() } }, { new:true });
        if (!completed) {
            await ChemicalBatch.updateOne({ _id:batch._id }, { $inc:{ disposedQuantity:-disposal.requestedQuantity } });
            return res.status(409).json({ success:false, message:"Disposal status changed. Stock update rolled back; refresh and retry." });
        }
        await createAuditLog({ performedBy:req.user._id, action:"COMPLETE", module:"DISPOSAL", description:`Disposal completed: ${completed.requestedQuantity} ${completed.unit}`, targetId:completed._id, ipAddress:req.ip });
        return res.json({ success:true, message:"Disposal completed and stock balance updated", disposal:completed });
    } catch(error) { console.error("Complete Disposal Error:",error); return res.status(500).json({ success:false, message:"Failed to complete disposal" }); }
};

module.exports = {
    createDisposalRequest,
    getDisposalRequests,
    approveDisposal,
    rejectDisposal,
    completeDisposal
};
