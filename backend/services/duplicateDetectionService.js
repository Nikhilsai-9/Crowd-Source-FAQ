const { GoogleGenAI } = require("@google/genai");
const { isMongoAvailable } = require("../db/mongo");
const FAQ = require("../models/FAQ");
const UserQuery = require("../models/UserQuery");
const DuplicateLink = require("../models/DuplicateLink");

let ai = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

function calculateJaccardSimilarity(str1, str2) {
  const words = (str) => new Set(str.toLowerCase().replace(/[^\w\s]/g, "").split(/\s+/).filter(Boolean));
  const set1 = words(str1);
  const set2 = words(str2);
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  if (union.size === 0) return 0;
  return intersection.size / union.size;
}

async function checkDuplicates(questionText, options = {}) {
  if (!questionText || typeof questionText !== "string") return [];
  if (!isMongoAvailable()) return [];

  const faqs = await FAQ.find().select("_id question").lean();
  const queries = await UserQuery.find().select("_id question").lean();
  
  const candidates = [
    ...faqs.map(f => ({ id: String(f._id), question: f.question, type: "faq" })),
    ...queries.map(q => ({ id: String(q._id), question: q.question, type: "query" }))
  ];

  const scored = candidates.map(c => ({
    ...c,
    jaccard: calculateJaccardSimilarity(questionText, c.question)
  })).filter(c => c.jaccard > 0.15)
    .sort((a, b) => b.jaccard - a.jaccard)
    .slice(0, 3);

  if (scored.length === 0) return [];

  const finalCandidates = [];

  if (ai) {
    try {
      const candidatesPrompt = scored.map((c, i) => `${i + 1}. [Type: ${c.type}] "${c.question}"`).join("\n");
      const prompt = `You are an expert duplicate Q&A detector. The user is asking: "${questionText}" Here are potential duplicates: ${candidatesPrompt} Verify if any of these are duplicates. Respond with a JSON array: [{"index": 1, "similarity": number, "explanation": "..."}]`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      const parsed = JSON.parse(response.text.trim().replace(/```json/g, "").replace(/```/g, "").trim());
      
      for (const res of parsed) {
        const item = scored[res.index - 1];
        if (item) {
          finalCandidates.push({
            id: item.id,
            type: item.type,
            question: item.question,
            similarity: res.similarity,
            explanation: res.explanation
          });
        }
      }
    } catch (err) {
      console.warn("Gemini duplicate check failed, using Jaccard fallback:", err.message);
    }
  }

  if (finalCandidates.length === 0) {
    for (const item of scored) {
      finalCandidates.push({
        id: item.id,
        type: item.type,
        question: item.question,
        similarity: Math.round(item.jaccard * 100) / 100,
        explanation: `Matches key vocabulary terms with ${Math.round(item.jaccard * 100)}% vocabulary overlap.`
      });
    }
  }

  if (options.persist !== false) {
    for (const cand of finalCandidates) {
      try {
        await DuplicateLink.findOneAndUpdate(
          { sourceId: questionText, targetId: cand.id },
          { similarity: cand.similarity, explanation: cand.explanation, status: cand.similarity > 0.7 ? "confirmed" : "pending" },
          { upsert: true, new: true }
        );
      } catch (err) {
        console.error("Failed to save DuplicateLink to Mongo:", err.message);
      }
    }
  }

  return finalCandidates.sort((a, b) => b.similarity - a.similarity);
}

module.exports = { checkDuplicates };
