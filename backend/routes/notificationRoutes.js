const router = require("express").Router();
const Notification = require("../models/Notification");

router.use(require("../middleware/authMiddleware"));

const handle = (fn) => async (req, res) => {
    try { await fn(req, res); }
    catch (error) { res.status(500).json({ success: false, message: "Notification request failed" }); }
};

router.get("/", handle(async (req, res) => {
    const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, notifications });
}));
router.delete("/", handle(async (req, res) => {
    await Notification.deleteMany({ user: req.user._id });
    res.json({ success: true });
}));
router.delete("/:id", handle(async (req, res) => {
    await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
    res.json({ success: true });
}));

module.exports = router;
