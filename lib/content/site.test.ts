import { describe, expect, it, vi } from "vitest";
import { builtInSite } from "@/content/site";
import { parseSiteSettings, siteSettingsSchema } from "./site";

describe("parseSiteSettings (tolerant read)", () => {
  it("returns the defaults for nothing stored", () => {
    expect(parseSiteSettings(undefined)).toEqual(builtInSite);
    expect(parseSiteSettings({})).toEqual(builtInSite);
    expect(parseSiteSettings("not an object")).toEqual(builtInSite);
  });

  it("keeps saved fields and fills in the rest from the defaults", () => {
    const settings = parseSiteSettings({ person: { title: "Staff AI Engineer" } });
    expect(settings.person.title).toBe("Staff AI Engineer");
    expect(settings.person.name).toBe(builtInSite.person.name);
    expect(settings.seo).toEqual(builtInSite.seo);
  });

  it("falls back to a section's defaults when it no longer validates", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const settings = parseSiteSettings({
      availability: { status: "maybe" }, // not a known status
      features: { museum: false },
    });
    expect(settings.availability).toEqual(builtInSite.availability);
    expect(settings.features.museum).toBe(false); // valid sections still apply
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("siteSettingsSchema (strict save)", () => {
  it("rejects a social link that isn't a URL", () => {
    const bad = {
      ...builtInSite,
      socials: [{ label: "LinkedIn", url: "linkedin.com/in/me", icon: "linkedin" }],
    };
    expect(siteSettingsSchema.safeParse(bad).success).toBe(false);
  });

  it("turns an empty optional email into null", () => {
    const parsed = siteSettingsSchema.parse({ ...builtInSite, person: { ...builtInSite.person, email: "" } });
    expect(parsed.person.email).toBeNull();
  });

  it("checks the assistant: a model id, a sane cap and retention, at most 12 saved answers", () => {
    const withAssistant = (assistant: Partial<typeof builtInSite.assistant>) =>
      siteSettingsSchema.safeParse({ ...builtInSite, assistant: { ...builtInSite.assistant, ...assistant } }).success;
    expect(withAssistant({})).toBe(true);
    expect(withAssistant({ model: "llama-3.3-70b-versatile" })).toBe(true);
    expect(withAssistant({ model: "gpt 4; drop table" })).toBe(false);
    expect(withAssistant({ dailyCap: -1 })).toBe(false);
    expect(withAssistant({ retentionDays: 0 })).toBe(false);
    const thirteen = Array.from({ length: 13 }, (_, i) => ({ question: `Q${i}?`, answer: "A." }));
    expect(withAssistant({ savedAnswers: thirteen })).toBe(false);
  });
});

describe("the assistant's settings", () => {
  it("are filled in from the defaults for settings saved before it existed", () => {
    const stored = { ...builtInSite } as Record<string, unknown>;
    delete stored.assistant;
    expect(parseSiteSettings(stored).assistant).toEqual(builtInSite.assistant);
  });

  it("keep what was saved and fill in the rest", () => {
    const settings = parseSiteSettings({ assistant: { name: "Ask Horyezon", dailyCap: 50 } });
    expect(settings.assistant.name).toBe("Ask Horyezon");
    expect(settings.assistant.dailyCap).toBe(50);
    expect(settings.assistant.savedAnswers).toEqual(builtInSite.assistant.savedAnswers);
  });

  it("ship with saved answers that link only to this site's pages", () => {
    for (const { answer } of builtInSite.assistant.savedAnswers) {
      for (const [, href] of answer.matchAll(/\]\(([^)]+)\)/g)) expect(href.startsWith("/")).toBe(true);
    }
  });
});

describe("the logo's settings", () => {
  const withLogo = (logo: Partial<typeof builtInSite.logo>) =>
    siteSettingsSchema.safeParse({ ...builtInSite, logo: { ...builtInSite.logo, ...logo } }).success;

  it("take hex colours, sane speeds and the known options only", () => {
    expect(withLogo({})).toBe(true);
    expect(withLogo({ iconBackground: "navy" })).toBe(false);
    expect(withLogo({ outer: { ...builtInSite.logo.outer, seconds: 601 } })).toBe(false);
    expect(withLogo({ places: { ...builtInSite.logo.places, header: { trigger: "sometimes" as never, speed: 1 } } })).toBe(false);
    expect(withLogo({ places: { ...builtInSite.logo.places, hero: { trigger: "always", speed: 8 } } })).toBe(false);
    expect(withLogo({ inner: { ...builtInSite.logo.inner, thickness: 3 } })).toBe(false);
    expect(withLogo({ glow: 2 })).toBe(false);
  });

  it("are filled in for settings saved before Admin → Logo existed", () => {
    const stored = { ...builtInSite } as Record<string, unknown>;
    delete stored.logo;
    expect(parseSiteSettings(stored).logo).toEqual(builtInSite.logo);
  });
});

