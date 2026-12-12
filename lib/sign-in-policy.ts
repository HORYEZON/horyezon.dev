// lib/sign-in-policy.ts
//
// What the admin login asks for after the password (v1.12, kalamari.arts'
// Docs/Admin_SignInMethods_121226.md): one second layer, and the other ways
// "Try another way" offers. Stored on the AdminSecurity row (signInPolicy,
// JSON); a row that never saved one reads the defaults below, which keep what
// two-factor gave before v1.12.
//
// Ported from kalamari.arts' lib/sign-in-policy.ts with its first section only:
// this admin has no Google / Facebook sign-in, so there's no second section
// (the plan's "horyezon.dev shows section 1 only"). The JSON keeps the same
// shape, { password: { … } }, so the four sites read alike.
//
// Browser-safe: no Prisma, no mail. The server side is lib/sign-in-policy-server.ts.
import { z } from "zod";

export const SECOND_LAYERS = ["none", "authenticator", "passkey", "pin", "sms", "email"] as const;
export type SecondLayer = (typeof SECOND_LAYERS)[number];
export type SignInMethod = Exclude<SecondLayer, "none">;
export const SIGN_IN_METHODS: SignInMethod[] = ["authenticator", "passkey", "pin", "sms", "email"];

export type PolicySection = "password";
export const POLICY_SECTIONS: PolicySection[] = ["password"];

export interface SectionPolicy {
  layer: SecondLayer;
  /** What "Try another way" offers besides the layer. Recovery codes aren't listed: they're always there while any are left. */
  others: SignInMethod[];
}

export interface SignInPolicy {
  password: SectionPolicy & {
    /** "Sign in with Face ID / fingerprint" on the login page: no password, no layer. */
    oneTapPasskey: boolean;
  };
}

/** Which methods the admin has ready. Recovery codes come with the authenticator. */
export type MethodsSetUp = Record<SignInMethod, boolean> & { recovery: boolean };

export const SECTION_NAMES: Record<PolicySection, string> = {
  password: "Email & password",
};

export const METHOD_NAMES: Record<SignInMethod, string> = {
  authenticator: "Authenticator app",
  passkey: "Fingerprint / Face ID",
  pin: "Personal PIN",
  sms: "Text a code (SMS)",
  email: "Email a code",
};

/** Wrong answers on a step before "Try another way" opens by itself (the owner's rule). */
export const OTHER_WAYS_OPEN_AFTER = 3;
/** A failed or cancelled Face ID / fingerprint opens it at once. */
export const OTHER_WAYS_OPEN_AFTER_PASSKEY = 1;

const methodSchema = z.enum(SIGN_IN_METHODS as [SignInMethod, ...SignInMethod[]]);
const sectionSchema = z.object({
  layer: z.enum(SECOND_LAYERS),
  others: z.array(methodSchema).max(SIGN_IN_METHODS.length),
});
export const signInPolicySchema = z.object({
  password: sectionSchema.extend({ oneTapPasskey: z.boolean() }),
});

/** No saved choice: what two-factor gave before v1.12 (the plan's §3.3). */
export function defaultSignInPolicy(row: { totpEnabled: boolean }): SignInPolicy {
  return {
    password: {
      layer: row.totpEnabled ? "authenticator" : "none",
      others: row.totpEnabled ? ["email", "pin"] : [],
      oneTapPasskey: false,
    },
  };
}

function tidy<T extends SectionPolicy>(section: T): T {
  const others = [...new Set(section.others)].filter((m) => m !== section.layer);
  return { ...section, others };
}

/** The stored JSON, or the defaults when there's none or it doesn't parse. */
export function readSignInPolicy(raw: unknown, row: { totpEnabled: boolean }): SignInPolicy {
  if (raw == null) return defaultSignInPolicy(row);
  const parsed = signInPolicySchema.safeParse(raw);
  if (!parsed.success) return defaultSignInPolicy(row);
  return { password: tidy(parsed.data.password) };
}

export interface SectionInUse {
  layer: SecondLayer;
  /** The other ways that are on and ready, in a fixed order. */
  others: SignInMethod[];
  /** Recovery codes: offered while any are left and there's a layer. */
  recovery: boolean;
}

/**
 * What the login asks for. A layer that isn't ready stays the layer (it fails
 * closed: the Security page and the routes that remove a method keep that
 * from happening); the other ways only list what's ready.
 */
export function sectionInUse(policy: SignInPolicy, section: PolicySection, ready: MethodsSetUp): SectionInUse {
  const { layer, others } = policy[section];
  if (layer === "none") return { layer, others: [], recovery: false };
  return {
    layer,
    others: SIGN_IN_METHODS.filter((m) => m !== layer && others.includes(m) && ready[m]),
    recovery: ready.recovery,
  };
}

/** Every answer the login accepts: the layer and the other ways (not recovery codes). */
export function acceptedMethods(inUse: SectionInUse): Set<SignInMethod> {
  const accepted = new Set<SignInMethod>(inUse.others);
  if (inUse.layer !== "none") accepted.add(inUse.layer);
  return accepted;
}

/** Why a policy can't be saved, or null. The server runs this on every save; the page runs it to grey out choices. */
export function signInPolicyProblem(policy: SignInPolicy, ready: MethodsSetUp): string | null {
  for (const section of POLICY_SECTIONS) {
    const { layer, others } = policy[section];
    if (layer !== "none" && !ready[layer]) return `Set up ${METHOD_NAMES[layer]} first.`;
    for (const m of others) {
      if (!ready[m]) return `Set up ${METHOD_NAMES[m]} first, or switch it off.`;
    }
  }
  if (policy.password.oneTapPasskey && !ready.passkey) return "One-tap Face ID / fingerprint needs a device added first.";
  return null;
}

/** One line for the email: what the login now asks for. */
export function describeSignInPolicy(policy: SignInPolicy): string[] {
  const { layer, others, oneTapPasskey } = policy.password;
  const then = layer === "none" ? "the password alone" : `the password, then ${METHOD_NAMES[layer]}`;
  const more = others.length ? `Try another way: ${others.map((m) => METHOD_NAMES[m]).join(", ")}` : null;
  return [
    `Signing in: ${then}`,
    ...(more ? [more] : []),
    `One-tap Face ID / fingerprint: ${oneTapPasskey ? "on" : "off"}`,
  ];
}
