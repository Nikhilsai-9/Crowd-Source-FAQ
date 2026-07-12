const { isMongoAvailable } = require("../db/mongo");
const Follow = require("../models/Follow");

async function autoFollow(userId, followableType, followableId) {
  if (!userId || userId === "anonymous" || !followableType || !followableId) {
    return null;
  }

  if (!["question", "tag"].includes(followableType)) {
    return null;
  }

  if (!isMongoAvailable()) return null;

  try {
    const existing = await Follow.findOne({
      userId,
      followableType,
      followableId: String(followableId)
    });

    if (existing) return existing;

    return await Follow.create({
      userId,
      followableType,
      followableId: String(followableId)
    });
  } catch (error) {
    console.error("Failed to auto-follow:", error.message);
    return null;
  }
}

async function getFollowers(followableType, followableId) {
  if (!isMongoAvailable()) return [];

  return Follow.find({
    followableType,
    followableId: String(followableId),
    isMuted: false
  });
}

module.exports = {
  autoFollow,
  getFollowers
};
