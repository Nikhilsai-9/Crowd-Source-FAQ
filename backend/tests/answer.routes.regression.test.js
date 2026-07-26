const request = require("supertest");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");

describe("answer route regression", () => {
  let app;
  let token;
  let userId;

  jest.setTimeout(30000);

  beforeAll(async () => {
    require("dotenv").config();
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "test_secret";
    
    jest.resetModules();

    const { connectMongo } = require("../db/mongo");
    await connectMongo();

    app = require("../server");

    // Seed User
    const User = require("../models/User");
    const user = await User.create({
      name: "Test User",
      email: `reg_user_${Date.now()}@example.com`,
      passwordHash: "hashed_password"
    });
    userId = user._id.toString();

    token = jwt.sign({ id: userId }, "test_secret");
  });

  afterAll(async () => {
    const User = require("../models/User");
    await User.deleteOne({ _id: userId }).catch(() => {});

    const mongoose = require("mongoose");
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  test("POST /api/answers returns exactly one successful response", async () => {
    const FAQ = require("../models/FAQ");
    const Answer = require("../models/Answer");

    const faq = await FAQ.create({
      question: "Is this a regression test?",
      answer: "Yes, it is."
    });
    const faqId = faq._id.toString();

    const response = await request(app)
      .post("/api/answers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        questionId: faqId,
        content: "This is a valid regression answer.",
        author: "Regression User"
      });

    expect(response.status).toBe(201);
    expect(response.body.status).toBe("success");
    expect(response.body.data).toBeDefined();

    await FAQ.deleteOne({ _id: faqId });
    await Answer.deleteOne({ questionId: faqId });
  });

  test("POST /api/answers rejects missing target", async () => {
    const response = await request(app)
      .post("/api/answers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        content: "This is an answer without a target question/query.",
        author: "Regression User"
      });

    expect(response.status).toBe(400);
    expect(response.body.status).toBe("error");
    expect(response.body.code).toBe("VALIDATION_ERROR");
  });

  test("POST /api/answers rejects non-existing target", async () => {
    const response = await request(app)
      .post("/api/answers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        questionId: "non-existent-faq-id",
        content: "This points to nothing.",
        author: "Regression User"
      });

    expect(response.status).toBe(404);
    expect(response.body.status).toBe("error");
    expect(response.body.code).toBe("QUESTION_NOT_FOUND");
  });
});
