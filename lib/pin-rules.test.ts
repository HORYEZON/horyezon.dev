import { describe, expect, it } from "vitest";
import { PIN_MAX_DIGITS, PIN_MIN_DIGITS, PIN_PATTERN, pinProblem } from "./pin-rules";

describe("personal PIN rules", () => {
  it("takes 6 to 8 digits", () => {
    expect([PIN_MIN_DIGITS, PIN_MAX_DIGITS]).toEqual([6, 8]);
    for (const pin of ["482915", "4829153", "48291537"]) expect(pinProblem(pin)).toBeNull();
    expect(pinProblem("48291")).toBe("Use 6 to 8 digits.");
    expect(pinProblem("482915370")).toBe("Use 6 to 8 digits.");
  });

  it("refuses anything but digits", () => {
    for (const pin of ["48291a", "4829 15", "４８２９１５"]) expect(pinProblem(pin)).toBe("Use digits only.");
  });

  it("refuses the same digit over and over", () => {
    for (const pin of ["111111", "00000000"]) expect(pinProblem(pin)).toMatch(/same digit/);
  });

  it("refuses straight runs, up or down", () => {
    for (const pin of ["012345", "123456", "23456789", "987654", "76543210"]) expect(pinProblem(pin)).toMatch(/straight run/);
    expect(pinProblem("124578")).toBeNull();
  });

  it("agrees with the pattern the server checks at sign-in", () => {
    expect(PIN_PATTERN.test("482915")).toBe(true);
    expect(PIN_PATTERN.test("48291")).toBe(false);
    expect(PIN_PATTERN.test("482915370")).toBe(false);
  });
});
