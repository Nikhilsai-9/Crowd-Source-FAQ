const mongoose = require("mongoose");
const { isMongoAvailable } = require("../db/mongo");
const FAQ = require("../models/FAQ");
const Bookmark = require("../models/Bookmark");
const Follow = require("../models/Follow");
const Vote = require("../models/Vote");

async function getPersonalizedRecommendations(userId, limit = 10) {
  if (!userId || userId === "anonymous") {
    return getFallbackRecommendations(limit);
  }

  if (!isMongoAvailable()) {
    return getFallbackRecommendations(limit);
  }

  const bookmarks = await Bookmark.find({ userId }).lean();
  const bookmarkedFaqIds = bookmarks.map((b) => b.questionId);

  const follows = await Follow.find({ userId }).lean();
  const followedTags = follows
    .filter((f) => f.followableType === "tag")
    .map((f) => f.followableId);
  const followedFaqIds = follows
    .filter((f) => f.followableType === "question" && mongoose.Types.ObjectId.isValid(f.followableId))
    .map((f) => new mongoose.Types.ObjectId(f.followableId));

  const votes = await Vote.find({ userId }).lean();
  const votedIds = votes.map((v) => v.targetId);

  const interactedFaqs = await FAQ.find({
    $or: [
      { _id: { $in: bookmarkedFaqIds } },
      { _id: { $in: followedFaqIds } }
    ]
  }).lean();

  const categories = new Set(interactedFaqs.map((f) => f.category));
  const tags = new Set([
    ...followedTags,
    ...interactedFaqs.flatMap((f) => f.tags || [])
  ]);

  const excludeIds = [
    ...bookmarkedFaqIds.map((id) => id.toString()),
    ...followedFaqIds.map((id) => id.toString()),
    ...votedIds.map((id) => id.toString())
  ];

  const matchConditions = [];
  if (categories.size > 0) {
    matchConditions.push({ category: { $in: Array.from(categories) } });
  }
  if (tags.size > 0) {
    matchConditions.push({ tags: { $in: Array.from(tags) } });
  }

  let recommended = [];
  if (matchConditions.length > 0) {
    recommended = await FAQ.find({
      _id: { $nin: excludeIds },
      $or: matchConditions
    })
      .sort({ searchBoost: -1, createdAt: -1 })
      .limit(limit)
      .lean();
  }

  if (recommended.length < limit) {
    const remainingLimit = limit - recommended.length;
    const recommendedIds = recommended.map((r) => r._id.toString());
    const allExclude = [...excludeIds, ...recommendedIds];

    const fallbacks = await FAQ.find({ _id: { $nin: allExclude } })
      .sort({ createdAt: -1 })
      .limit(remainingLimit)
      .lean();

    recommended = [...recommended, ...fallbacks];
  }

  return recommended.map((faq) => ({
    ...faq,
    id: faq._id.toString()
  }));
}

async function getFallbackRecommendations(limit = 10) {
  if (!isMongoAvailable()) return [];

  const faqs = await FAQ.find().sort({ searchBoost: -1, createdAt: -1 }).limit(limit).lean();
  return faqs.map((faq) => ({
    ...faq,
    id: faq._id.toString()
  }));
}

module.exports = {
  getPersonalizedRecommendations
};
