require("dotenv").config();

const connectDB = require("../config/db");
const User = require("../models/User");

const seedAdmin = async () => {
    try {
        await connectDB();

        const name = process.env.ADMIN_NAME;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        if (!name || !email || !password) {
            throw new Error("Admin environment variables are missing");
        }

        if (password.length < 6) {
            throw new Error("Admin password must contain at least 6 characters");
        }

        const existingAdmin = await User.findOne({
            email: email.toLowerCase()
        });

        if (existingAdmin) {
            console.log("Admin account already exists.");
            return;
        }

        const admin = await User.create({
            name,
            email,
            password,
            role: "admin",
            isActive: true
        });

        console.log("Admin created successfully!");
        console.log("Admin Email:", admin.email);
        console.log("Role:", admin.role);

    } catch (error) {
        console.error("Admin Seed Error:", error.message);
        process.exitCode = 1;

    } finally {
        const mongoose = require("mongoose");
        await mongoose.disconnect();
    }
};

seedAdmin();