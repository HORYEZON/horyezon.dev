import { describe, expect, it, vi } from "vitest";
import { BadRequestError } from "@/lib/http";

vi.mock("@/lib/db", () => ({ db: null, requireDb: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

const { patchSettings, mergeSections } = await import("./settings");
const { builtInSite } = await import("@/content/site");
const { parseSiteSettings, siteSettingsSchema } = await import("@/lib/content/site");

describe("patchSettings", () => {
  it("takes only an object of known sections", async () => {
    await expect(patchSettings([])).rejects.toBeInstanceOf(BadRequestError);
    await expect(patchSettings("assistant")).rejects.toBeInstanceOf(BadRequestError);
    await expect(patchSettings({ assistant: {}, theme: "dark" })).rejects.toThrow("Unknown settings section: theme.");
  });
});

describe("mergeSections", () => {
  it("changes only the fields sent, so one admin page never undoes another", () => {
    const merged = mergeSections(builtInSite, { person: { title: "Principal Engineer" } }) as typeof builtInSite;
    expect(merged.person.title).toBe("Principal Engineer");
    expect(merged.person.bio).toBe(builtInSite.person.bio);
    expect(merged.person.name).toBe(builtInSite.person.name);
    expect(merged.logo).toEqual(builtInSite.logo);
    expect(siteSettingsSchema.safeParse(merged).success).toBe(true);
  });

  it("replaces a list whole", () => {
    const merged = mergeSections(builtInSite, { socials: [] }) as typeof builtInSite;
    expect(merged.socials).toEqual([]);
  });
});

describe("hero settings", () => {
  it("the defaults validate, and stored settings without a hero get them", () => {
    expect(siteSettingsSchema.shape.hero.safeParse(builtInSite.hero).success).toBe(true);
    expect(parseSiteSettings({ person: builtInSite.person }).hero).toEqual(builtInSite.hero);
  });

  it("a bad value falls back to the defaults instead of breaking the page", () => {
    expect(parseSiteSettings({ hero: { effect: "explode" } }).hero).toEqual(builtInSite.hero);
    expect(parseSiteSettings({ hero: { letterMs: 5 } }).hero).toEqual(builtInSite.hero);
  });

  it("a partial hero keeps the defaults for what it doesn't say", () => {
    expect(parseSiteSettings({ hero: { effect: "scramble" } }).hero).toEqual({ ...builtInSite.hero, effect: "scramble" });
  });
});
