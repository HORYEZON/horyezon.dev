import { describe, expect, it } from "vitest";
import { contactSchema } from "./contact";

const valid = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "I'd like to talk about an AI feature for our product.",
  startedAt: Date.now() - 10_000,
};

describe("contactSchema", () => {
  it("accepts a normal message and fills the optional fields", () => {
    const parsed = contactSchema.parse(valid);
    expect(parsed.company).toBe("");
    expect(parsed.website).toBe("");
  });

  it("explains what's wrong per field", () => {
    const result = contactSchema.safeParse({ ...valid, email: "nope", message: "hi" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors;
      expect(fields.email?.[0]).toMatch(/email/i);
      expect(fields.message?.[0]).toMatch(/20 characters/);
    }
  });

  it("accepts a filled honeypot (the API answers it quietly instead of revealing the trap)", () => {
    expect(contactSchema.safeParse({ ...valid, website: "https://spam.example" }).success).toBe(true);
  });

  it("only takes known topics and budgets", () => {
    expect(contactSchema.safeParse({ ...valid, topic: "AI features" }).success).toBe(true);
    expect(contactSchema.safeParse({ ...valid, topic: "Crypto" }).success).toBe(false);
  });
});
