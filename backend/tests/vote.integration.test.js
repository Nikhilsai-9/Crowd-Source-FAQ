const request = require("supertest");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");

describe("vote integration", () => {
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

  test("aggregates vote counts on target answers correctly when votes are toggled", async () => {
    const User = require("../models/User");
    const Answer = require("../models/Answer");
    const Vote = require("../models/Vote");

    // Create user and answer in MongoDB
    const user = await User.create({
      name: "Voter",
      email: `voter_${Date.now()}@example.com`,
      passwordHash: "hashed_password"
    });
    const userId = user._id.toString();

    const mongoose = require("mongoose");
    const testQuestionId = new mongoose.Types.ObjectId();

    const answer = await Answer.create({
      questionId: testQuestionId,
      content: "Voteable Answer Content",
      author: "Author Name",
      userId: "author-id",
      votes: 0
    });
    const answerId = answer._id.toString();
    const token = jwt.sign({ id: userId }, "test_secret");

    // 1. Upvote it
    const upvoteRes = await request(app)
      .post("/api/votes")
      .set("Authorization", `Bearer ${token}`)
      .send({
        targetType: "answer",
        targetId: answerId,
        value: 1
      });

    expect(upvoteRes.status).toBe(201);

    // Verify answers.votes === 1
    const storedAnswer1 = await Answer.findById(answerId);
    expect(storedAnswer1.votes).toBe(1);

    // 2. Toggle same vote off
    const toggleOffRes = await request(app)
      .post("/api/votes")
      .set("Authorization", `Bearer ${token}`)
      .send({
        targetType: "answer",
        targetId: answerId,
        value: 1
      });

    expect(toggleOffRes.status).toBe(200);

    // Verify answers.votes === 0
    const storedAnswer0 = await Answer.findById(answerId);
    expect(storedAnswer0.votes).toBe(0);
    
    // Cleanup Mongo
    await User.deleteOne({ _id: userId });
    await Answer.deleteOne({ _id: answerId });
  });
});
