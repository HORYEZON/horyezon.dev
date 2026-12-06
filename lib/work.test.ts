import { describe, expect, it } from "vitest";
import { builtInSite } from "@/content/site";
import { parseSiteSettings, siteSettingsSchema } from "@/lib/content/site";
import { contentSecurityPolicy } from "@/lib/security/csp";
import { DEFAULT_WORK_CARD, SAMPLE_CARDS, cardArt, cardDetailsOf, cardProjectFrom, completeWorkCards, defaultCardFor, isMediaAddress } from "./work";

const project = { slug: "kalamari-arts", accentColor: "#FF5A36", version: "v7.16" };

describe("the work cards (v1.7)", () => {
  it("draws the project's own art by default: its colour, initials, slug and newest version", () => {
    expect(cardArt(project, undefined, "KA")).toEqual({ rings: ["#FF5A36", "#FF5A36", "#FF5A36"], name: "KA", caption: "KALAMARI-ARTS · v7.16" });
    expect(cardArt({ ...project, version: null }, DEFAULT_WORK_CARD, "KA").caption).toBe("KALAMARI-ARTS");
  });

  it("takes a card's own circle colours, letters and version", () => {
    const art = cardArt(project, { ...DEFAULT_WORK_CARD, rings: ["#111111", null, "#7AD6FA"], name: "KALA", version: "v8.0" }, "KA");
    expect(art).toEqual({ rings: ["#111111", "#FF5A36", "#7AD6FA"], name: "KALA", caption: "KALAMARI-ARTS · v8.0" });
  });

  it("starts kalamari.arts and ScriptOverNovel with the recorded samples, and the rest with nothing of their own", () => {
    expect(builtInSite.work.cards["kalamari-arts"].video).toBe("/videos/kalamari-arts.webm");
    expect(builtInSite.work.cards["scriptovernovel-music"].poster).toBe("/videos/scriptovernovel-music.webp");
    expect(defaultCardFor("kalamari-arts")).toBe(SAMPLE_CARDS["kalamari-arts"]);
    expect(defaultCardFor("kstudio")).toEqual(DEFAULT_WORK_CARD);
  });

  it("accepts this site's files and https addresses only", () => {
    expect(isMediaAddress("/videos/kalamari-arts.webm")).toBe(true);
    expect(isMediaAddress("https://media.example.com/projects/2026/12/clip.mp4")).toBe(true);
    expect(isMediaAddress("http://example.com/clip.mp4")).toBe(false);
    expect(isMediaAddress("javascript:alert(1)")).toBe(false);
    expect(isMediaAddress("/videos/../\"><script>")).toBe(false);
  });

  it("checks what's saved, and keeps the owner's choices over the samples", () => {
    const withWork = (cards: Record<string, unknown>) => siteSettingsSchema.safeParse({ ...builtInSite, work: { cards } }).success;
    expect(withWork({ kstudio: { ...DEFAULT_WORK_CARD, rings: ["#123456", null, null], name: "KS" } })).toBe(true);
    expect(withWork({ kstudio: { ...DEFAULT_WORK_CARD, video: "javascript:alert(1)" } })).toBe(false);
    expect(withWork({ kstudio: { ...DEFAULT_WORK_CARD, rings: ["red", null, null] } })).toBe(false);
    expect(withWork({ kstudio: { ...DEFAULT_WORK_CARD, name: "TOOLONGNAME" } })).toBe(false);
    // The owner took kalamari's video off: it stays off, and ScriptOverNovel keeps its sample.
    const cards = parseSiteSettings({ work: { cards: { "kalamari-arts": { ...DEFAULT_WORK_CARD } } } }).work.cards;
    expect(cards["kalamari-arts"].video).toBeNull();
    expect(cards["scriptovernovel-music"].video).toBe("/videos/scriptovernovel-music.webm");
    // A card saved before a later field existed is completed, not dropped.
    expect(completeWorkCards({ kstudio: { name: "KS" } })).toEqual({ kstudio: { ...DEFAULT_WORK_CARD, name: "KS" } });
  });

  it("lets the clips play: media from this site and https (R2)", () => {
    const policy = contentSecurityPolicy({ development: false, preview: false });
    expect(policy).toContain("media-src 'self' blob: https:");
  });

  it("reads an admin row as a card's project, whatever the row left out (v1.8)", () => {
    const project = cardProjectFrom({ id: "p1", slug: "new-one", name: "New One", tagline: "A thing", status: "LIVE", liveUrl: "https://new.example", accentColor: "#123456", featured: true, published: false, stack: ["Next.js", 3] });
    expect(project).toMatchObject({ id: "p1", slug: "new-one", status: "LIVE", liveUrl: "https://new.example", featured: true, published: false, stack: ["Next.js"], version: null, coverImage: null });
    expect(cardProjectFrom({ id: "p2", slug: "bare", name: "Bare" })).toMatchObject({ status: "BUILDING", liveUrl: null, accentColor: "#7AD6FA", featured: false, published: true, tagline: "" });
    expect(cardDetailsOf(project)).toEqual({ name: "New One", tagline: "A thing", liveUrl: "https://new.example", status: "LIVE", featured: true, published: false });
  });
});
