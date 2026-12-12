// lib/sign-in-policy.test.ts — Ways to sign in (v1.12, kalamari.arts'
// Docs/Admin_SignInMethods_121226.md), the first section only.
import { describe, expect, it, vi } from "vitest";
import {
  acceptedMethods,
  defaultSignInPolicy,
  describeSignInPolicy,
  readSignInPolicy,
  sectionInUse,
  signInPolicyProblem,
  type MethodsSetUp,
} from "./sign-in-policy";

vi.mock("@/lib/db", () => ({ requireDb: () => ({}) }));
vi.mock("@/lib/mail", () => ({ isMailConfigured: () => true }));
vi.mock("@/lib/sms", () => ({ isSmsConfigured: () => false }));
const { layerBlocker, methodsSetUp, policyOf } = await import("./sign-in-policy-server");

const nothing: MethodsSetUp = { authenticator: false, passkey: false, pin: false, sms: false, email: true, recovery: false };
const everything: MethodsSetUp = { authenticator: true, passkey: true, pin: true, sms: true, email: true, recovery: true };

const row = (over: Partial<Parameters<typeof methodsSetUp>[0] & object> = {}) => ({
  totpEnabled: false,
  totpSecret: null,
  totpRecoveryCodes: [],
  pinHash: null,
  signInPolicy: null,
  phone: null,
  phoneVerifiedAt: null,
  ...over,
});

describe("sign-in policy", () => {
  it("keeps what two-factor gave before v1.12 when nothing was saved", () => {
    expect(defaultSignInPolicy({ totpEnabled: false }).password).toEqual({ layer: "none", others: [], oneTapPasskey: false });
    expect(defaultSignInPolicy({ totpEnabled: true }).password).toEqual({ layer: "authenticator", others: ["email", "pin"], oneTapPasskey: false });
  });

  it("reads a broken saved value as the defaults, drops the layer from its own other ways, and ignores a second section", () => {
    expect(readSignInPolicy({ password: "nope" }, { totpEnabled: true }).password.layer).toBe("authenticator");
    const read = readSignInPolicy(
      { password: { layer: "pin", others: ["pin", "email", "email"], oneTapPasskey: false }, oauth: { layer: "none", others: [] } },
      { totpEnabled: false }
    );
    expect(read).toEqual({ password: { layer: "pin", others: ["email"], oneTapPasskey: false } });
  });

  it("offers only the other ways that are ready, and keeps a layer that isn't (fails closed)", () => {
    const policy = readSignInPolicy({ password: { layer: "sms", others: ["pin", "email"], oneTapPasskey: false } }, { totpEnabled: false });
    const inUse = sectionInUse(policy, "password", nothing);
    expect(inUse).toEqual({ layer: "sms", others: ["email"], recovery: false });
    expect([...acceptedMethods(inUse)].sort()).toEqual(["email", "sms"]);
    expect(acceptedMethods(sectionInUse(defaultSignInPolicy({ totpEnabled: false }), "password", everything)).size).toBe(0);
  });

  it("refuses what isn't set up", () => {
    const pinLayer = readSignInPolicy({ password: { layer: "pin", others: [], oneTapPasskey: true } }, { totpEnabled: false });
    expect(signInPolicyProblem(pinLayer, nothing)).toMatch(/Set up Personal PIN first/);
    expect(signInPolicyProblem(pinLayer, { ...nothing, pin: true })).toMatch(/One-tap/);
    expect(signInPolicyProblem(pinLayer, everything)).toBeNull();
    const other = readSignInPolicy({ password: { layer: "email", others: ["passkey"], oneTapPasskey: false } }, { totpEnabled: false });
    expect(signInPolicyProblem(other, nothing)).toMatch(/Fingerprint \/ Face ID first, or switch it off/);
  });

  it("describes the login for the email", () => {
    expect(describeSignInPolicy(defaultSignInPolicy({ totpEnabled: true }))).toEqual([
      "Signing in: the password, then Authenticator app",
      "Try another way: Email a code, Personal PIN",
      "One-tap Face ID / fingerprint: off",
    ]);
    expect(describeSignInPolicy(defaultSignInPolicy({ totpEnabled: false }))[0]).toBe("Signing in: the password alone");
  });
});

describe("the AdminSecurity row's side", () => {
  it("knows what's set up: no row is nothing but email; a texted code needs a confirmed number and the key", () => {
    expect(methodsSetUp(null, 0)).toEqual({ authenticator: false, recovery: false, pin: false, email: true, passkey: false, sms: false });
    const set = methodsSetUp(row({ totpEnabled: true, totpSecret: "S", totpRecoveryCodes: ["h"], pinHash: "p", phone: "639171234567", phoneVerifiedAt: new Date() }), 2);
    expect(set).toEqual({ authenticator: true, recovery: true, pin: true, email: true, passkey: true, sms: false });
    expect(policyOf(null).password.layer).toBe("none");
  });

  it("blocks removing the saved layer's method, but not with nothing saved", () => {
    expect(layerBlocker(row({ totpEnabled: true, totpSecret: "S" }), "authenticator")).toBeNull();
    const saved = row({ pinHash: "p", signInPolicy: { password: { layer: "pin", others: [], oneTapPasskey: false } } });
    expect(layerBlocker(saved, "pin")).toMatch(/Personal PIN is the second layer/);
    expect(layerBlocker(saved, "authenticator")).toBeNull();
  });
});
