const { isMongoAvailable } = require("../db/mongo");
const { enqueueJob } = require("./queueService");
const UserQuery = require("../models/UserQuery");
const FAQ = require("../models/FAQ");

async function withRetry(operation, { attempts = 3, baseDelayMs = 250 } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      await new Promise((resolve) =>
        setTimeout(resolve, baseDelayMs * 2 ** (attempt - 1))
      );
    }
  }

  throw lastError;
}

let syncInProgress = false;

function extractKeywords(text) {
  if (!text) return [];

  const stopWords = new Set([
    "the", "is", "are", "a", "an", "to", "of", "for", "in", "on",
    "and", "or", "with", "how", "what", "when", "where", "why",
    "do", "does", "can", "i", "we", "you"
  ]);

  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word))
    .slice(0, 12);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function promoteResolvedQueries() {
  if (!isMongoAvailable()) return;

  const resolvedQueries = await UserQuery.find({
    status: "resolved",
    promoted: false,
    answer: { $ne: "" }
  });

  for (const query of resolvedQueries) {
    const existingFaq = await FAQ.findOne({
      question: new RegExp(`^${escapeRegex(query.question)}$`, "i")
    });

    if (!existingFaq) {
      await FAQ.create({
        question: query.question,
        answer: query.answer,
        keywords: extractKeywords(`${query.question} ${query.answer}`),
        sourceQueryId: query._id,
        category: query.category || "General",
        tags: query.tags || [],
        userId: query.userId || "anonymous",
        authorName: query.authorName || "Anonymous"
      });
    }

    query.promoted = true;
    await query.save();
  }
}

async function runSyncPipeline() {
  if (syncInProgress) {
    return;
  }

  syncInProgress = true;

  try {
    if (isMongoAvailable()) {
      await promoteResolvedQueries();
    }
  } catch (error) {
    console.error("Sync pipeline error:", error.message);
  } finally {
    syncInProgress = false;
  }
}

function startSyncPipeline() {
  const interval = Number(process.env.SYNC_INTERVAL_MS || 30000);

  setInterval(runSyncPipeline, interval);

  console.log(`Sync pipeline started. Interval: ${interval}ms`);
}

function enqueueSyncPipeline() {
  enqueueJob({
    type: "sync",
    handler: runSyncPipeline
  });
}

module.exports = {
  runSyncPipeline,
  enqueueSyncPipeline,
  startSyncPipeline,
  extractKeywords,
  withRetry
};
