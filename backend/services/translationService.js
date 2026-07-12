const { GoogleGenAI } = require("@google/genai");
const { isMongoAvailable } = require("../db/mongo");
const FAQTranslation = require("../models/FAQTranslation");
const FAQ = require("../models/FAQ");

let ai = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });
}

async function translateContent(text, targetLanguage) {
  if (!text || typeof text !== "string") return "";

  if (ai) {
    try {
      const prompt = `Translate the following text into ${targetLanguage}. Maintain the tone and layout. Return ONLY the translated text, no introductory comments.

Text:
${text}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      return response.text.trim();
    } catch (err) {
      console.error("Gemini translation failed:", err.message);
    }
  }

  // Fallback translation representation
  return `[Translated to ${targetLanguage}] ${text}`;
}

async function addFAQTranslation({ faqId, language, question, answer, userId }) {
  // 1. Resolve FAQ first to ensure it exists and get canonical texts
  let faqText = null;
  if (isMongoAvailable()) {
    try {
      faqText = await FAQ.findById(faqId);
    } catch (err) {
      console.error("Failed to find FAQ:", err.message);
    }
  }

  if (!faqText) {
    throw new Error("FAQ not found");
  }

  // 2. Perform translations if not provided
  let translatedQuestion = question;
  let translatedAnswer = answer;
  let translatedBy = "user";

  if (!translatedQuestion) {
    translatedQuestion = await translateContent(faqText.question, language);
    translatedBy = "ai";
  }
  if (!translatedAnswer) {
    translatedAnswer = await translateContent(faqText.answer, language);
    translatedBy = "ai";
  }

  // 3. Save to MongoDB
  if (isMongoAvailable()) {
    try {
      await FAQTranslation.findOneAndUpdate(
        { faqId, language },
        {
          question: translatedQuestion,
          answer: translatedAnswer,
          translatedBy,
          translationProvenance: translatedBy === "ai" ? "Gemini 2.5 Flash" : `User ${userId}`
        },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.error("Failed to save translation to MongoDB:", err.message);
    }
  }

  return {
    faqId,
    language,
    question: translatedQuestion,
    answer: translatedAnswer,
    translatedBy
  };
}

module.exports = {
  translateContent,
  addFAQTranslation
};
