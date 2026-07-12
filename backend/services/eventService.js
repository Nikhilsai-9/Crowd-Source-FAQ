const { isMongoAvailable } = require("../db/mongo");
const Event = require("../models/Event");

async function trackEvent({
  type,
  userId = "anonymous",
  targetType = "",
  targetId = "",
  metadata = {}
}) {
  try {
    if (!isMongoAvailable()) return null;

    return await Event.create({
      type,
      userId,
      targetType,
      targetId,
      metadata
    });
  } catch (error) {
    console.error("Failed to track event:", error.message);
  }

  return null;
}

module.exports = {
  trackEvent
};
