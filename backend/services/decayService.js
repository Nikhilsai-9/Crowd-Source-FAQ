const FAQ = require("../models/FAQ");
const { isMongoAvailable } = require("../db/mongo");

async function runRelevanceDecayJob() {
  if (!isMongoAvailable()) return;

  const now = new Date();
  const faqs = await FAQ.find();
  
  for (const faq of faqs) {
    const lastReviewed = faq.lastReviewedAt || faq.createdAt || now;
    const daysSinceReview = Math.max(0, (now - new Date(lastReviewed)) / (1000 * 60 * 60 * 24));
    
    const staleScore = daysSinceReview * 0.1;
    faq.staleScore = staleScore;
    
    if (staleScore > 5 && !faq.needsUpdate) {
      faq.needsUpdate = true;
      faq.updateReason = `Relevance decayed over time (${Math.round(daysSinceReview)} days since last review)`;
    }
    await faq.save();
  }
}

module.exports = {
  runRelevanceDecayJob
};
