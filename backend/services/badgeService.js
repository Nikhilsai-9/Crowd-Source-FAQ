const { isMongoAvailable } = require("../db/mongo");
const User = require("../models/User");
const Event = require("../models/Event");
const Notification = require("../models/Notification");

/**
 * Calculates the maximum consecutive days of activity.
 * @param {string[]} dateStrings Array of date strings in YYYY-MM-DD format (or timestamp)
 */
function calculateMaxConsecutiveDays(dateStrings) {
  if (!dateStrings || dateStrings.length === 0) return 0;
  
  const normalizedDates = dateStrings
    .map(d => {
      if (!d) return null;
      const datePart = String(d).split(/[T ]/)[0];
      return datePart;
    })
    .filter(Boolean);

  const dates = normalizedDates
    .map(d => new Date(d + 'T00:00:00Z'))
    .sort((a, b) => a - b);
  
  const uniqueDates = [];
  for (const d of dates) {
    if (uniqueDates.length === 0 || uniqueDates[uniqueDates.length - 1].getTime() !== d.getTime()) {
      uniqueDates.push(d);
    }
  }

  if (uniqueDates.length === 0) return 0;

  let maxStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < uniqueDates.length; i++) {
    const diffTime = Math.abs(uniqueDates[i] - uniqueDates[i - 1]);
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) {
      currentStreak++;
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
      }
    } else if (diffDays > 1) {
      currentStreak = 1;
    }
  }

  return maxStreak;
}

/**
 * Checks and awards badges to a user based on their stats and activity.
 */
async function checkAndAwardBadges(userId) {
  if (!userId || userId === "anonymous") return [];
  if (!isMongoAvailable()) return [];

  const mongoUser = await User.findById(userId);
  if (!mongoUser) return [];

  const userReputation = mongoUser.reputation || 0;
  const questionsCount = mongoUser.questionsCount || 0;
  const answersCount = mongoUser.answersCount || 0;
  const currentBadges = mongoUser.badges || [];

  const events = await Event.find({ userId }).select("createdAt");
  const eventDates = events.map(e => e.createdAt.toISOString());
  const maxStreak = calculateMaxConsecutiveDays(eventDates);

  const earnedBadges = new Set(currentBadges);

  if (questionsCount >= 1) earnedBadges.add("First Question");
  if (answersCount >= 1) earnedBadges.add("First Answer");
  if (answersCount >= 10) earnedBadges.add("Ten Answers Master");
  if (userReputation >= 100) earnedBadges.add("Century Contributor");
  if (maxStreak >= 3) earnedBadges.add("Streak Starter");
  if (maxStreak >= 7) earnedBadges.add("Streak Legend");

  const newBadgesList = Array.from(earnedBadges);
  const newlyAwarded = newBadgesList.filter(b => !currentBadges.includes(b));

  if (newlyAwarded.length > 0) {
    await User.findByIdAndUpdate(userId, { badges: newBadgesList });

    for (const badge of newlyAwarded) {
      const msg = `Congratulations! You have been awarded the "${badge}" badge!`;
      await Notification.create({
        userId: String(userId),
        message: msg,
        eventType: "badge_awarded",
        followableType: "user",
        followableId: String(userId)
      });
    }
  }

  return newlyAwarded;
}

/**
 * Adjusts user reputation, question, and answer counts and triggers badge evaluation.
 */
async function adjustUserStats(userId, { questionsCountDelta = 0, answersCountDelta = 0, reputationDelta = 0 } = {}) {
  if (!userId || userId === "anonymous") return;
  if (!isMongoAvailable()) return;

  await User.findByIdAndUpdate(userId, {
    $inc: {
      questionsCount: questionsCountDelta,
      answersCount: answersCountDelta,
      reputation: reputationDelta
    }
  });

  checkAndAwardBadges(userId).catch(err => {
    console.error(`Failed to award badges for user ${userId}:`, err.message);
  });
}

module.exports = {
  checkAndAwardBadges,
  adjustUserStats,
  calculateMaxConsecutiveDays
};
