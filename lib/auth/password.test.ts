import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(await verifyPassword("correct horse battery stapler", hash)).toBe(false);
  });

  it("never contains '$' (Next's .env loader would expand it)", async () => {
    expect(await hashPassword("another long password")).not.toContain("$");
  });

  it("salts every hash", async () => {
    const [a, b] = await Promise.all([hashPassword("same password here"), hashPassword("same password here")]);
    expect(a).not.toBe(b);
  });

  it("treats malformed hashes as a plain no", async () => {
    for (const stored of ["", "scrypt:1:2", "$2b$10$abc", "scrypt:16384:8:1:@@@:@@@"]) {
      expect(await verifyPassword("anything at all", stored)).toBe(false);
    }
  });

  it("refuses short passwords", async () => {
    await expect(hashPassword("short")).rejects.toThrow(/12 characters/);
  });
});
