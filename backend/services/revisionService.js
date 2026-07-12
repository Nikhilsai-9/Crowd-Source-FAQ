const { isMongoAvailable } = require("../db/mongo");
const FAQ = require("../models/FAQ");
const Answer = require("../models/Answer");
const FAQRevision = require("../models/FAQRevision");
const QueryRevision = require("../models/QueryRevision");
const AnswerRevision = require("../models/AnswerRevision");
const { trackEvent } = require("./eventService");

async function saveFaqRevision(faqId, data) {
  if (!isMongoAvailable()) return null;
  
  const { question, answer, category, tags, userId, authorName } = data;
  return await FAQRevision.create({
    faqId,
    question,
    answer,
    category,
    tags: Array.isArray(tags) ? tags : (tags ? tags.split(",").filter(Boolean) : []),
    userId: userId || "anonymous",
    authorName: authorName || "Anonymous"
  });
}

async function saveQueryRevision(queryId, data) {
  if (!isMongoAvailable()) return null;
  
  const { question, description, answer, category, tags, status, userId, authorName } = data;
  return await QueryRevision.create({
    queryId,
    question,
    description: description || "",
    answer: answer || "",
    category: category || "General",
    tags: Array.isArray(tags) ? tags : (tags ? tags.split(",").filter(Boolean) : []),
    status: status || "pending",
    userId: userId || "anonymous",
    authorName: authorName || "Anonymous"
  });
}

async function saveAnswerRevision(answerId, data) {
  if (!isMongoAvailable()) return null;
  
  const { content, userId, authorName } = data;
  return await AnswerRevision.create({
    answerId,
    content,
    userId: userId || "anonymous",
    authorName: authorName || "Community Member"
  });
}

async function getFaqRevisions(faqId) {
  if (!isMongoAvailable()) return [];
  return await FAQRevision.find({ faqId }).sort({ createdAt: -1 });
}

async function getAnswerRevisions(answerId) {
  if (!isMongoAvailable()) return [];
  return await AnswerRevision.find({ answerId }).sort({ createdAt: -1 });
}

async function rollbackFaq(faqId, revisionId, actor) {
  if (!isMongoAvailable()) throw new Error("MongoDB not available");

  const revision = await FAQRevision.findById(revisionId);
  if (!revision || String(revision.faqId) !== String(faqId)) {
    throw new Error("Revision not found");
  }

  const currentFaq = await FAQ.findById(faqId);
  if (!currentFaq) {
    throw new Error("FAQ not found");
  }

  await saveFaqRevision(faqId, {
    question: currentFaq.question,
    answer: currentFaq.answer,
    category: currentFaq.category,
    tags: currentFaq.tags,
    userId: actor.id,
    authorName: actor.name
  });

  currentFaq.question = revision.question;
  currentFaq.answer = revision.answer;
  currentFaq.category = revision.category;
  currentFaq.tags = revision.tags;
  await currentFaq.save();

  await trackEvent({
    type: "faq_rollback",
    userId: actor.id,
    targetType: "faq",
    targetId: String(faqId),
    metadata: { revisionId: String(revisionId) }
  });

  return currentFaq;
}

async function rollbackAnswer(answerId, revisionId, actor) {
  if (!isMongoAvailable()) throw new Error("MongoDB not available");

  const revision = await AnswerRevision.findById(revisionId);
  if (!revision || String(revision.answerId) !== String(answerId)) {
    throw new Error("Revision not found");
  }

  const currentAnswer = await Answer.findById(answerId);
  if (!currentAnswer) {
    throw new Error("Answer not found");
  }

  await saveAnswerRevision(answerId, {
    content: currentAnswer.content,
    userId: actor.id,
    authorName: actor.name
  });

  currentAnswer.content = revision.content;
  await currentAnswer.save();

  await trackEvent({
    type: "answer_rollback",
    userId: actor.id,
    targetType: "answer",
    targetId: String(answerId),
    metadata: { revisionId: String(revisionId) }
  });

  return currentAnswer;
}

async function getQueryRevisions(queryId) {
  if (!isMongoAvailable()) return [];
  return await QueryRevision.find({ queryId }).sort({ createdAt: -1 });
}

module.exports = {
  saveFaqRevision,
  saveQueryRevision,
  saveAnswerRevision,
  getFaqRevisions,
  getQueryRevisions,
  getAnswerRevisions,
  rollbackFaq,
  rollbackAnswer
};

