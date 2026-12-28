require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const resetAdminPassword = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const email = process.env.ADMIN_EMAIL;
        const newPassword = process.env.ADMIN_PASSWORD;

        if (!email || !newPassword || newPassword.length < 6) {
            throw new Error("Valid admin email and password required");
        }

        const hashedPassword = await bcrypt.hash(newPassword, 12);

        const admin = await User.findOneAndUpdate(
            { email: email.toLowerCase() },
            { $set: { password: hashedPassword } },
            { new: true }
        );

        if (!admin) {
            throw new Error("Admin account not found");
        }

        console.log("Admin password reset successfully!");

    } catch (error) {
        console.error("Password Reset Error:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

resetAdminPassword();