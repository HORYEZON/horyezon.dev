import { generate } from "otplib";
import { describe, expect, it } from "vitest";
import { consumeRecoveryCode, generateRecoveryCodes, generateTotpSecret, totpKeyUri, verifyTotpToken } from "./totp";

describe("two-factor codes", () => {
  it("accepts the authenticator's current code and refuses an hour-old one", async () => {
    const secret = generateTotpSecret();
    expect(await verifyTotpToken(await generate({ secret }), secret)).toBe(true);
    const old = await generate({ secret, epoch: Math.floor(Date.now() / 1000) - 3600 });
    expect(await verifyTotpToken(old, secret)).toBe(false);
  });

  it("treats a malformed code or secret as a plain no", async () => {
    const secret = generateTotpSecret();
    expect(await verifyTotpToken("abcdef", secret)).toBe(false);
    expect(await verifyTotpToken("123456", "not a secret!")).toBe(false);
  });

  it("labels the authenticator entry Horyezon", () => {
    expect(totpKeyUri("owner@example.com", generateTotpSecret())).toMatch(/^otpauth:\/\/totp\/Horyezon:owner%40example\.com\?.*issuer=Horyezon/);
  });
});

describe("recovery codes", () => {
  it(
    "makes 10 typeable codes, kept only as scrypt hashes, each good once",
    async () => {
      const { plaintext, hashed } = await generateRecoveryCodes();
      expect(plaintext).toHaveLength(10);
      for (const code of plaintext) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
      expect(hashed.every((hash) => hash.startsWith("scrypt:32768:"))).toBe(true);
      expect(hashed.some((hash) => plaintext.some((code) => hash.includes(code)))).toBe(false);

      const left = await consumeRecoveryCode(` ${plaintext[3].toLowerCase()} `, hashed);
      expect(left).toHaveLength(9);
      expect(await consumeRecoveryCode(plaintext[3], left!)).toBeNull();
      expect(await consumeRecoveryCode("not-a-code", hashed)).toBeNull();
    },
    60_000
  );
});
