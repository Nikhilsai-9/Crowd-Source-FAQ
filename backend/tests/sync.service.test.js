const { extractKeywords, withRetry, runSyncPipeline } = require("../services/syncService");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");

describe("sync service tests", () => {
  beforeAll(async () => {
    process.env.NODE_ENV = "test";
    jest.resetModules();
  });

  describe("extractKeywords", () => {
    test("extracts useful keywords and removes common words", () => {
      const keywords = extractKeywords("How do I upload the signed NOC document?");
      expect(keywords).toContain("upload");
      expect(keywords).toContain("signed");
      expect(keywords).toContain("noc");
      expect(keywords).not.toContain("how");
      expect(keywords).not.toContain("the");
    });
  });

  describe("withRetry helper", () => {
    test("retries operation and succeeds if subsequent attempt works", async () => {
      let calls = 0;
      const operation = async () => {
        calls += 1;
        if (calls < 2) {
          throw new Error("Temporary network fail");
        }
        return "Success";
      };

      const result = await withRetry(operation, { attempts: 3, baseDelayMs: 5 });
      expect(result).toBe("Success");
      expect(calls).toBe(2);
    });

    test("fails if maximum attempts are exceeded", async () => {
      let calls = 0;
      const operation = async () => {
        calls += 1;
        throw new Error("Persistent failure");
      };

    });
  });
});
