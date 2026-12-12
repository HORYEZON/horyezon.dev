// lib/sms.test.ts — the phone for texted codes (v1.12).
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { semaphore: { apiUrl: "http://localhost" } }, features: { sms: false } }));
const { maskPhone, normalizePhPhone, sendSmsCode } = await import("./sms");

describe("Philippine mobile numbers", () => {
  it("takes the ways people type them, and nothing else", () => {
    for (const typed of ["09171234567", "9171234567", "+63 917 123 4567", "63-917-123-4567", "(0917) 123.4567"]) {
      expect(normalizePhPhone(typed)).toBe("639171234567");
    }
    for (const typed of ["0917123456", "08171234567", "+1 917 123 4567", "0917-ABC-4567", ""]) expect(normalizePhPhone(typed)).toBeNull();
  });

  it("shows enough to recognise the number, not to learn it", () => {
    expect(maskPhone("639171234567")).toBe("0917 ••• 4567");
    expect(maskPhone(null)).toBe("your phone");
  });

  it("sends nothing without SEMAPHORE_API_KEY", async () => {
    expect(await sendSmsCode("639171234567", "123456")).toEqual({ ok: false, error: "not-configured" });
  });
});
