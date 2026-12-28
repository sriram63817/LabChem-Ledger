
const mongoose = require("mongoose");
const User = require("../models/User");
const createAuditLog = require("../utils/auditLogger");

const getUsers = async (req, res) => {
    try {
        const users = await User.find()
            .select("-password")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: users.length,
            users
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to fetch users"
        });
    }
};

const createUser = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const allowedRoles = [
            "admin",
            "lab_staff",
            "safety_officer"
        ];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user role"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 6 characters"
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const user = await User.create({
            name,
            email: normalizedEmail,
            password,
            role
        });

        await createAuditLog({
            performedBy: req.user._id,
            action: "CREATE",
            module: "USER",
            description: `Created user ${user.email} with role ${user.role}`,
            targetId: user._id,
            ipAddress: req.ip
        });

        return res.status(201).json({
            success: true,
            message: "User created successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            }
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to create user"
        });
    }
};

const updateUserRole = async (req, res) => {
    try {
        const { role } = req.body;

        const allowedRoles = [
            "admin",
            "lab_staff",
            "safety_officer"
        ];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user role"
            });
        }

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own role"
            });
        }

        const oldRole = user.role;
        user.role = role;
        await user.save();

        await createAuditLog({
            performedBy: req.user._id,
            action: "UPDATE_ROLE",
            module: "USER",
            description: `Changed ${user.email} role from ${oldRole} to ${role}`,
            targetId: user._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "User role updated successfully"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to update user role"
        });
    }
};


const updateUserProfile = async (req, res) => {
    try {
        const { name, password, role } = req.body;
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        if (name !== undefined) {
            if (!String(name).trim()) return res.status(400).json({ success: false, message: "Name is required" });
            user.name = String(name).trim();
        }
        if (password !== undefined && password !== "") {
            if (String(password).length < 8) return res.status(400).json({ success: false, message: "Password must contain at least 8 characters" });
            user.password = String(password);
        }
        if (role !== undefined) {
            if (!["admin", "lab_staff", "safety_officer"].includes(role)) return res.status(400).json({ success: false, message: "Invalid role" });
            if (user._id.equals(req.user._id) && role !== user.role) return res.status(400).json({ success: false, message: "You cannot change your own role" });
            user.role = role;
        }
        await user.save();
        await createAuditLog({ performedBy: req.user._id, action: "UPDATE", module: "USER", description: `Updated profile for ${user.email}`, targetId: user._id, ipAddress: req.ip });
        return res.json({ success: true, message: "User updated successfully", user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive } });
    } catch (error) {
        console.error("Update user profile:", error.message);
        return res.status(500).json({ success: false, message: "Unable to update user" });
    }
};


const deactivateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot deactivate your own account"
            });
        }

        if (user.role === "admin") {
            return res.status(400).json({
                success: false,
                message: "Admin accounts cannot be deactivated"
            });
        }

        if (!user.isActive) {
            return res.status(400).json({
                success: false,
                message: "User is already inactive"
            });
        }

        user.isActive = false;
        await user.save();

        await createAuditLog({
            performedBy: req.user._id,
            action: "DEACTIVATE",
            module: "USER",
            description: `Deactivated user ${user.email}`,
            targetId: user._id,
            ipAddress: req.ip
        });

        return res.status(200).json({
            success: true,
            message: "User deactivated successfully"
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to deactivate user"
        });
    }
};

const activateUser = async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(req.params.id, { isActive: true }, { new: true });
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        await createAuditLog({ performedBy: req.user._id, action: "ACTIVATE", module: "USER",
            description: `Activated user ${user.email}`, targetId: user._id, ipAddress: req.ip });
        return res.json({ success: true, message: "User activated successfully" });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to activate user" });
    }
};

// Users referenced by lab records are kept, so that compliance history stays complete
const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        if (user._id.equals(req.user._id)) {
            return res.status(400).json({ success: false, message: "You cannot delete your own account" });
        }
        for (const Model of Object.values(mongoose.models)) {
            if (["User", "AuditLog", "Notification"].includes(Model.modelName)) continue;
            const paths = Object.values(Model.schema.paths).filter((p) => p.options.ref === "User");
            if (paths.length && await Model.exists({ $or: paths.map((p) => ({ [p.path]: user._id })) })) {
                return res.status(409).json({ success: false, message: "This user has lab records. Deactivate the account instead." });
            }
        }
        await user.deleteOne();
        await require("../models/Notification").deleteMany({ user: user._id });
        await createAuditLog({ performedBy: req.user._id, action: "DELETE", module: "USER",
            description: `Deleted user ${user.email}`, targetId: user._id, ipAddress: req.ip });
        return res.json({ success: true, message: "User deleted successfully" });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Unable to delete user" });
    }
};

module.exports = {
    activateUser,
    deleteUser,
    getUsers,
    createUser,
    updateUserRole,
    updateUserProfile,
    deactivateUser
};
