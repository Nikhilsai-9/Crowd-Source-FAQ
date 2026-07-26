const request = require("supertest");
const express = require("express");

describe("support routes", () => {
  let app;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    const supportRoutes = require("../routes/supportRoutes");
    app.use("/api/support", supportRoutes);
  });

  it("POST /api/support/ticket validates required fields", async () => {
    const res = await request(app)
      .post("/api/support/ticket")
      .send({ name: "" });

    expect(res.statusCode).toBe(400);
    expect(res.body.status).toBe("error");
  });

  it("POST /api/support/ticket successfully submits ticket and triggers email", async () => {
    const res = await request(app)
      .post("/api/support/ticket")
      .send({
        name: "Sai Nikhil",
        email: "testuser@example.com",
        subject: "Need help with API integration",
        message: "Hello, I would like to get help configuring the learning paths feature."
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe("success");
    expect(res.body.data.ticketId).toBeDefined();
    expect(res.body.data.sentTo).toBe("sainikhil3816@gmail.com");
  });
});
