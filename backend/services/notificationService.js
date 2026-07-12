const { isMongoAvailable } = require("../db/mongo");
const Notification = require("../models/Notification");
const { getFollowers } = require("./followService");

async function dispatchNotification(eventConfig) {
  const {
    eventType,
    triggeredByUserId,
    followableType,
    followableId,
    message
  } = eventConfig;

  if (!followableType || !followableId || !message) return;
  if (!isMongoAvailable()) return;

  try {
    const followers = await getFollowers(followableType, followableId);

    for (const follower of followers) {
      const targetUserId = follower.userId || follower.user_id;

      if (!targetUserId) continue;

      if (triggeredByUserId && String(targetUserId) === String(triggeredByUserId)) {
        continue;
      }

      await Notification.create({
        userId: String(targetUserId),
        followId: String(follower._id || follower.id || ""),
        message,
        eventType: eventType || "",
        followableType,
        followableId: String(followableId)
      });
    }
  } catch (error) {
    console.error("Failed to dispatch notifications:", error.message);
  }
}

module.exports = {
  dispatchNotification
};
