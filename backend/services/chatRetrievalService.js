const { GoogleGenAI } = require("@google/genai");
const { isMongoAvailable } = require("../db/mongo");
const FAQ = require("../models/FAQ");
const ChatLog = require("../models/ChatLog");

let ai = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });
}

async function searchFAQsForContext(queryText) {
  if (!isMongoAvailable()) return [];

  const keywords = queryText.toLowerCase().split(/\s+/).filter(Boolean);
  if (keywords.length === 0) return [];

  const faqs = await FAQ.find({
    $or: keywords.map(kw => ({
      $or: [
        { question: { $regex: kw, $options: "i" } },
        { answer: { $regex: kw, $options: "i" } }
      ]
    }))
  }).limit(3);

  return faqs.map(faq => ({
    id: faq._id.toString(),
    question: faq.question,
    answer: faq.answer
  }));
}

async function runChatAssistant({ message, history = [], userId = "anonymous" }) {
  // 1. Retrieve FAQs for context
  const matchedFaqs = await searchFAQsForContext(message);

  const contextStr = matchedFaqs.map((faq, i) => {
    return `[FAQ ID: ${faq.id}]\nQ: ${faq.question}\nA: ${faq.answer}`;
  }).join("\n\n");

  let botResponse = "";
  const citations = matchedFaqs.map(faq => faq.id);

  // 2. Query Gemini if available
  if (ai) {
    try {
      const formattedHistory = history.map(h => ({
        role: h.role === "user" ? "user" : "model",
        parts: [{ text: h.text }]
      }));

      const contextPrompt = `
You are the CrowdFAQ RAG AI Assistant. Answer the user's message using the following matching FAQ context where relevant.
Include source citations in brackets (e.g. "[FAQ ID: <id>]") if you use information from the FAQ context.
If no context is provided or it doesn't answer the question, answer to the best of your ability, indicating you didn't find specific matching FAQs.

FAQ Context:
${contextStr || "No matching FAQs found in database."}

Current User Message: ${message}
`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          ...formattedHistory,
          { role: "user", parts: [{ text: contextPrompt }] }
        ]
      });

      botResponse = response.text;
    } catch (err) {
      console.error("Gemini chat call failed, using fallback:", err.message);
    }
  }

  // 3. Fallback answer if Gemini is offline
  if (!botResponse) {
    if (matchedFaqs.length > 0) {
      botResponse = `Based on FAQ topic: "${matchedFaqs[0].question}", the answer is: ${matchedFaqs[0].answer} [FAQ ID: ${matchedFaqs[0].id}]`;
    } else {
      botResponse = "I'm sorry, I am currently offline and couldn't find any direct matches in the FAQ database to answer your question.";
    }
  }

  // 4. Save Chat Log to MongoDB
  if (isMongoAvailable()) {
    try {
      const log = new ChatLog({
        userId,
        message,
        response: botResponse,
        retrievedFaqs: citations
      });
      await log.save();
    } catch (err) {
      console.error("Failed to save ChatLog to Mongo:", err.message);
    }
  }

  return {
    response: botResponse,
    citations
  };
}

module.exports = {
  runChatAssistant
};
