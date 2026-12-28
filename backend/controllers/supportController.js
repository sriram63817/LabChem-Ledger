const nodemailer = require("nodemailer");

const sendSupportRequest = async (req, res) => {
    try {
        const { subject, message } = req.body;
        if (typeof subject !== "string" || !subject.trim() || subject.length > 120 || typeof message !== "string" || message.trim().length < 10 || message.length > 5000) {
            return res.status(400).json({ success: false, message: "Enter a subject and a message between 10 and 5,000 characters." });
        }

        const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SUPPORT_EMAIL, SMTP_FROM } = process.env;
        if (!SMTP_HOST || !SMTP_PORT || !SUPPORT_EMAIL || !SMTP_FROM) {
            return res.status(503).json({ success: false, message: "Support email is not configured. Please contact your administrator directly." });
        }

        const transporter = nodemailer.createTransport({
            host: SMTP_HOST,
            port: Number(SMTP_PORT),
            secure: Number(SMTP_PORT) === 465,
            ...(SMTP_USER && SMTP_PASSWORD ? { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } } : {})
        });
        await transporter.sendMail({
            from: SMTP_FROM,
            to: SUPPORT_EMAIL,
            replyTo: req.user.email,
            subject: `[LabChem Ledger] ${subject.trim()}`,
            text: `Support request from ${req.user.name} (${req.user.email}, ${req.user.role})\n\n${message.trim()}`
        });
        return res.status(202).json({ success: true, message: "Support request sent to your administrator." });
    } catch (error) {
        console.error("Support Request Error:", error.message);
        return res.status(503).json({ success: false, message: "Unable to send the support request. Try again later." });
    }
};

module.exports = { sendSupportRequest };
