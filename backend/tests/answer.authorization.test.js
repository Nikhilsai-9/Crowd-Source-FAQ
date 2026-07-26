const request = require("supertest");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");

describe("answer authorization integration", () => {
  let app;

  beforeAll(async () => {
    require("dotenv").config();
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "test_secret";
    
    jest.resetModules();

    const { connectMongo } = require("../db/mongo");
    await connectMongo();

    app = require("../server");
  });

  afterAll(async () => {
    const mongoose = require("mongoose");
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  test("stores correct userId and ignores spoofed values when authenticated", async () => {
    const User = require("../models/User");
    const Answer = require("../models/Answer");
    const FAQ = require("../models/FAQ");

    // Create a user in Mongo
    const userA = await User.create({
      name: "User A",
      email: `user_a_${Date.now()}@example.com`,
      passwordHash: "hashed_password"
    });
    const userAId = userA._id.toString();

    const faq = await FAQ.create({
      question: "What is this?",
      answer: "This is a test question.",
      userId: userAId
    });
    const faqId = faq._id.toString();

    const token = jwt.sign({ id: userAId }, "test_secret");

    const response = await request(app)
      .post("/api/answers")
      .set("Authorization", `Bearer ${token}`)
      .set("user-id", "spoofed-user-header")
      .send({
        questionId: faqId,
        content: "This is a valid answer.",
        author: "Spoofed Author",
        userId: "spoofed-user-id"
      });

    if (response.status !== 201) {
      console.log("Response error body:", response.body);
    }
    expect(response.status).toBe(201);
    
    const storedAnswer = await Answer.findOne({ questionId: faqId });
    expect(storedAnswer).toBeDefined();
    expect(storedAnswer.userId).toBe(userAId);
    expect(storedAnswer.author).toBe("User A");

    // Cleanup
    await User.deleteOne({ _id: userAId });
    await FAQ.deleteOne({ _id: faqId });
    if (storedAnswer) {
      await Answer.deleteOne({ _id: storedAnswer._id });
    }
  });
});
