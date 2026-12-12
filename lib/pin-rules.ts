// lib/pin-rules.ts
//
// The personal PIN's rules (v1.10, kalamari.arts' Docs/Admin_LoginSecurity_120626.md), in a
// module the browser can import: Admin → Security checks a PIN as it's
// typed, and the login page sizes its field, with the same numbers the server
// enforces in lib/pin.ts. No bcrypt and no database here.

/** The owner's choice (12/06/26): "6 hanggang 8 digits". */
export const PIN_MIN_DIGITS = 6;
export const PIN_MAX_DIGITS = 8;

/** Wrong PINs in a row before the PIN locks (the owner's "5 mali → lock 15 min"). */
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCK_MINUTES = 15;

// v1.12: where the PIN is asked is the admin's choice (Admin → Security → Ways
// to sign in); "Try another way" opens after OTHER_WAYS_OPEN_AFTER wrong
// answers (lib/sign-in-policy.ts).

export const PIN_PATTERN = /^\d{6,8}$/;

/**
 * Why `pin` can't be a PIN, as a line to show under the field, or null when
 * it can. The two patterns refused are the ones a person reaches for first,
 * so they're the ones a guesser tries first.
 */
export function pinProblem(pin: string): string | null {
  if (!/^\d*$/.test(pin)) return "Use digits only.";
  if (pin.length < PIN_MIN_DIGITS || pin.length > PIN_MAX_DIGITS) {
    return `Use ${PIN_MIN_DIGITS} to ${PIN_MAX_DIGITS} digits.`;
  }
  if (/^(\d)\1+$/.test(pin)) return "Not the same digit over and over.";
  if ("0123456789".includes(pin) || "9876543210".includes(pin)) {
    return "Not a straight run like 123456.";
  }
  return null;
}
