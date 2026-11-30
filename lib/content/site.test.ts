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
});
