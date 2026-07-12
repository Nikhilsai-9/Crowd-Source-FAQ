const express = require("express");
const router = express.Router();
const { isMongoAvailable } = require("../db/mongo");
const UserQuery = require("../models/UserQuery");
const FAQ = require("../models/FAQ");
const Answer = require("../models/Answer");
const User = require("../models/User");
const ModerationRecord = require("../models/ModerationRecord");
const { requireAuth, requireRole } = require("../middleware/auth");

router.use(requireAuth);
router.use(requireRole("moderator", "admin"));

router.get("/pending-queries", async (req, res) => {
  try {
    if (!isMongoAvailable()) {
      return res.status(503).json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "MongoDB is not available" });
    }
    const queries = await UserQuery.find({ status: "pending" }).sort({ createdAt: -1 });
    return res.json({ status: "success", storage: "mongodb", data: queries });
  } catch (error) {
    res.status(500).json({ status: "error", code: "ADMIN_PENDING_QUERIES_FAILED", message: "Failed to fetch pending queries", details: error.message });
  }
});

router.get("/overview", async (req, res) => {
  try {
    if (!isMongoAvailable()) {
      return res.status(503).json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "MongoDB is not available" });
    }
    const [users, faqs, queries, answers] = await Promise.all([
      User.countDocuments(), FAQ.countDocuments(), UserQuery.countDocuments(), Answer.countDocuments()
    ]);
    return res.json({ status: "success", storage: "mongodb", data: { users, faqs, queries, answers } });
  } catch (error) {
    res.status(500).json({ status: "error", code: "ADMIN_OVERVIEW_FAILED", message: "Failed to fetch overview", details: error.message });
  }
});

router.post("/relevance-decay", async (req, res) => {
  try {
    const { runRelevanceDecayJob } = require("../services/decayService");
    await runRelevanceDecayJob();
    return res.json({ status: "success", message: "Relevance decay calculation completed successfully" });
  } catch (error) {
    res.status(500).json({ status: "error", code: "DECAY_CALCULATION_FAILED", message: "Failed to calculate relevance decay", details: error.message });
  }
});

router.get("/needs-update", async (req, res) => {
  try {
    const { runRelevanceDecayJob } = require("../services/decayService");
    await runRelevanceDecayJob().catch(err => console.error("Decay job failed:", err.message));
    if (!isMongoAvailable()) {
      return res.status(503).json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "MongoDB is not available" });
    }
    const faqs = await FAQ.find({ needsUpdate: true }).sort({ staleScore: -1 });
    return res.json({ status: "success", storage: "mongodb", data: faqs });
  } catch (error) {
    res.status(500).json({ status: "error", code: "ADMIN_NEEDS_UPDATE_FAILED", message: "Failed to fetch FAQs needing updates", details: error.message });
  }
});

router.get("/moderation-queue", async (req, res) => {
  try {
    if (!isMongoAvailable()) {
      return res.status(503).json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "MongoDB is not available" });
    }
    const records = await ModerationRecord.find({ status: { $in: ["needs_review", "escalated"] } }).sort({ createdAt: -1 });
    return res.json({ status: "success", storage: "mongodb", data: records });
  } catch (error) {
    res.status(500).json({ status: "error", code: "ADMIN_MODERATION_QUEUE_FAILED", message: "Failed to fetch moderation queue", details: error.message });
  }
});

router.get("/moderation/:id/explanation", async (req, res) => {
  try {
    const { id } = req.params;
    if (!isMongoAvailable()) {
      return res.status(503).json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "MongoDB is not available" });
    }
    const record = await ModerationRecord.findById(id);
    if (!record) {
      return res.status(404).json({ status: "error", code: "MODERATION_RECORD_NOT_FOUND", message: "Moderation record not found" });
    }
    return res.json({ status: "success", storage: "mongodb", data: { flagged: record.flagged, confidence: record.confidence, categories: record.categories, reason: record.reason } });
  } catch (error) {
    res.status(500).json({ status: "error", code: "ADMIN_MODERATION_EXPLANATION_FAILED", message: "Failed to fetch moderation explanation", details: error.message });
  }
});

router.patch("/moderation/:id/action", async (req, res) => {
  try {
    const { id } = req.params;
    const { action, note } = req.body;
    if (!["approve", "reject", "escalate"].includes(action)) {
      return res.status(400).json({ status: "error", code: "INVALID_MODERATION_ACTION", message: "Action must be approve, reject, or escalate" });
    }
    if (!isMongoAvailable()) {
      return res.status(503).json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "MongoDB is not available" });
    }

    let status = "needs_review";
    let moderationStatus = "needs_review";
    if (action === "approve") { status = "approved"; moderationStatus = "approved"; }
    else if (action === "reject") { status = "rejected"; moderationStatus = "rejected"; }
    else if (action === "escalate") { status = "escalated"; moderationStatus = "escalated"; }

    const actor = req.user.email || req.user.id || "moderator";
    const record = await ModerationRecord.findById(id);
    if (record) {
      record.status = status;
      record.reviewedBy = actor;
      record.reviewedAt = new Date();
      record.auditTrail.push({ action, actor, timestamp: new Date(), note: note || `Action: ${action}` });
      await record.save();

      const targetId = record.targetId;
      if (record.targetType === "faq") await FAQ.findByIdAndUpdate(targetId, { moderationStatus });
      else if (record.targetType === "query") await UserQuery.findByIdAndUpdate(targetId, { moderationStatus });
      else if (record.targetType === "answer") await Answer.findByIdAndUpdate(targetId, { moderationStatus });
    }
    return res.json({ status: "success", message: "Moderation action completed" });
  } catch (error) {
    res.status(500).json({ status: "error", code: "ADMIN_MODERATION_ACTION_FAILED", message: "Failed to perform moderation action", details: error.message });
  }
});

router.get("/knowledge-gaps", async (req, res) => {
  try {
    if (!isMongoAvailable()) {
      return res.status(503).json({ status: "error", code: "SERVICE_UNAVAILABLE", message: "MongoDB is not available" });
    }
    const unansweredQueries = await UserQuery.find({ answer: "", status: "pending" }).sort({ createdAt: -1 });
    const staleFAQs = await FAQ.find({ needsUpdate: true }).sort({ staleScore: -1 });
    return res.json({ status: "success", storage: "mongodb", data: { unansweredQueries, staleFAQs } });
  } catch (error) {
    res.status(500).json({ status: "error", code: "ADMIN_KNOWLEDGE_GAPS_FAILED", message: "Failed to fetch knowledge gaps", details: error.message });
  }
});

module.exports = router;
