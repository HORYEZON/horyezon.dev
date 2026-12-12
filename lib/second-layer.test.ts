// lib/second-layer.test.ts — the login accepts the layer and the other ways
// switched on for it, and nothing else (v1.12).
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ burned: [] as string[][] }));
vi.mock("@/lib/db", () => ({
  requireDb: () => ({
    adminSecurity: {
      update: async ({ data }: { data: { totpRecoveryCodes: string[] } }) => {
        state.burned.push(data.totpRecoveryCodes);
      },
    },
  }),
}));
vi.mock("@/lib/passkeys", () => ({ verifyAssertion: async (raw: string) => (raw === "good" ? { ok: true, passkeyId: "p" } : { ok: false, reason: "bad-passkey" }) }));
vi.mock("@/lib/security/pin", () => ({
  checkPinAtSignIn: async (_row: unknown, pin: string) => (pin === "246813" ? { ok: true } : { ok: false, reason: "bad-pin", left: 4 }),
}));
vi.mock("@/lib/security/totp", () => ({
  verifyTotpToken: async (code: string) => code === "111111",
  consumeRecoveryCode: async (code: string, hashed: string[]) => (code === "RECO-VERY" ? hashed.slice(1) : null),
}));
vi.mock("@/lib/login-codes", () => ({
  checkLoginCode: async (_who: unknown, channel: string, code: string) =>
    code === "222222" ? { ok: true } : channel === "sms" ? { ok: false, reason: "email-code-expired" } : { ok: false, reason: "bad-email-code", left: 3 },
}));

const { checkSecondLayer } = await import("./second-layer");

const row = { totpSecret: "S", totpRecoveryCodes: ["a", "b"], pinHash: "p", pinLockedUntil: null };
const none = { code: "", pin: "", emailCode: "", passkey: "", smsCode: "" };
type Section = Parameters<typeof checkSecondLayer>[2];
const pinLayer: Section = { layer: "pin", others: ["email"], recovery: true };
const check = (answer: Partial<typeof none>, section: Section = pinLayer) => checkSecondLayer("owner@example.com", row, section, { ...none, ...answer }, new Headers());

describe("the second layer", () => {
  it("with no answer, asks for one (not a failed try)", async () => {
    expect(await check({})).toEqual({ ok: false, missing: true });
  });

  it("takes the layer and the other ways that are on", async () => {
    expect(await check({ pin: "246813" })).toEqual({ ok: true, method: "pin" });
    expect(await check({ pin: "135792" })).toMatchObject({ ok: false, reason: "bad-pin", error: "wrong_pin_4" });
    expect(await check({ emailCode: "222222" })).toEqual({ ok: true, method: "email-code" });
    expect(await check({ emailCode: "999999" })).toMatchObject({ ok: false, error: "wrong_email_code_3" });
  });

  it("refuses a way that's switched off, even posted by hand", async () => {
    expect(await check({ smsCode: "222222" })).toMatchObject({ ok: false, reason: "method-off", error: "method_off" });
    expect(await check({ passkey: "good" })).toMatchObject({ ok: false, reason: "method-off", error: "method_off" });
    // The authenticator isn't on here, so its code is no good, but a recovery code still is (and is used up).
    expect(await check({ code: "111111" })).toMatchObject({ ok: false, reason: "bad-totp-code", error: "invalid_code" });
    expect(await check({ code: "RECO-VERY" })).toEqual({ ok: true, method: "recovery-code" });
    expect(state.burned).toEqual([["b"]]);
  });

  it("checks Face ID / fingerprint and texted codes when they're on", async () => {
    const all: Section = { layer: "passkey", others: ["sms", "authenticator"], recovery: false };
    expect(await check({ passkey: "good" }, all)).toEqual({ ok: true, method: "passkey" });
    expect(await check({ passkey: "forged" }, all)).toMatchObject({ ok: false, reason: "bad-passkey", error: "passkey_failed" });
    expect(await check({ smsCode: "222222" }, all)).toEqual({ ok: true, method: "sms-code" });
    expect(await check({ smsCode: "000000" }, all)).toMatchObject({ ok: false, reason: "sms-code-expired", error: "sms_code_expired" });
    expect(await check({ code: "111111" }, all)).toEqual({ ok: true, method: "authenticator" });
    expect(await check({ code: "RECO-VERY" }, all)).toMatchObject({ ok: false, error: "invalid_code" });
  });
});
