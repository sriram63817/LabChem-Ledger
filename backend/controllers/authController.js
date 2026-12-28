const User = require("../models/User");
const createAuditLog = require("../utils/auditLogger");
const jwt = require("jsonwebtoken");

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive. Contact Admin."
            });
        }

        const isPasswordValid = await user.comparePassword(password);

        if (!isPasswordValid) {
            await createAuditLog({ performedBy: user._id, action: "LOGIN_FAILED", module: "AUTH",
                description: `Failed login for ${user.email}`, ipAddress: req.ip });
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        await User.updateOne({ _id: user._id }, { lastLogin: new Date() });
        await createAuditLog({ performedBy: user._id, action: "LOGIN", module: "AUTH",
            description: `${user.email} logged in`, ipAddress: req.ip });

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Server error during login"
        });
    }
};
const getMe = async (req, res) => {
    return res.status(200).json({
        success: true,
        user: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role,
            isActive: req.user.isActive
        }
    });
};

const logout = async (req, res) => {
    await createAuditLog({ performedBy: req.user._id, action: "LOGOUT", module: "AUTH",
        description: `${req.user.email} logged out`, ipAddress: req.ip });
    res.json({ success: true });
};

module.exports = { login, getMe, logout };