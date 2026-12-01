/**
 * Integrity checks on the built-in content: the mistakes that would only show
 * up as a broken page (duplicate slugs, a release pointing at no project, a
 * placeholder accidentally published).
 */
import { describe, expect, it } from "vitest";
import { siteSettingsSchema } from "@/lib/content/site";
import { PROJECT_STATUSES } from "@/lib/content/types";
import { ICON_NAMES } from "@/lib/icons";
import { builtInExperience } from "./experience";
import { builtInProjects } from "./projects";
import { builtInServices } from "./services";
import { builtInReleases } from "./releases";
import { builtInShipLog } from "./ship-log";
import { builtInSite } from "./site";
import { builtInSkills } from "./skills";

const unique = (values: string[]) => new Set(values).size === values.length;

describe("built-in content", () => {
  it("site settings pass the STRICT schema the admin saves with", () => {
    expect(() => siteSettingsSchema.parse(builtInSite)).not.toThrow();
  });

  it("projects have unique ids and slugs, URL-safe slugs and valid colours", () => {
    expect(unique(builtInProjects.map((p) => p.id))).toBe(true);
    expect(unique(builtInProjects.map((p) => p.slug))).toBe(true);
    for (const project of builtInProjects) {
      expect(project.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(project.accentColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(PROJECT_STATUSES).toContain(project.status);
    }
  });

  it("only live projects have a live URL, and every URL is https", () => {
    for (const project of builtInProjects) {
      const urls = [project.liveUrl, project.repoUrl, project.docsUrl, project.doorUrl].filter(Boolean);
      for (const url of urls) expect(url).toMatch(/^https:\/\//);
      if (project.status === "LIVE") expect(project.liveUrl).toBeTruthy();
    }
  });

  it("every ship log entry points at a known project and has a valid date", () => {
    const slugs = new Set(builtInProjects.map((p) => p.slug));
    expect(unique(builtInShipLog.map((e) => e.id))).toBe(true);
    for (const entry of builtInShipLog) {
      if (entry.projectSlug) expect(slugs.has(entry.projectSlug)).toBe(true);
      expect(Number.isNaN(Date.parse(entry.shippedAt))).toBe(false);
    }
  });

  it("the full release history: unique ids and keys, known projects, the hand-written titles win", () => {
    const releases = builtInReleases();
    const slugs = new Set(builtInProjects.map((p) => p.slug));
    expect(releases.length).toBeGreaterThan(300);
    expect(unique(releases.map((r) => r.id))).toBe(true);
    expect(unique(releases.map((r) => `${r.projectSlug}|${r.externalId}`))).toBe(true);
    expect(unique(releases.map((r) => `${r.projectSlug}|${r.version}`))).toBe(true);
    for (const release of releases) {
      expect(slugs.has(release.projectSlug!)).toBe(true);
      expect(release.version).toMatch(/^v\d+(\.\d+)*$/);
      expect(release.title.length).toBeGreaterThan(3);
      expect(release.title.length).toBeLessThanOrEqual(240);
      expect(release.externalId).toBe(`timeline:${release.version}`);
    }
    // Every hand-written entry is in there, with its own id and title.
    for (const entry of builtInShipLog) {
      const release = releases.find((r) => r.projectSlug === entry.projectSlug && r.version === entry.version);
      expect(release).toMatchObject({ id: entry.id, title: entry.title });
    }
    // From the first version to the latest, for each product.
    const versions = (slug: string) => releases.filter((r) => r.projectSlug === slug).map((r) => r.version);
    expect(versions("kalamari-arts")).toContain("v1.0");
    expect(versions("scriptovernovel-music")).toContain("v1.0");
    const dates = releases.map((r) => r.shippedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("the products with a release notes feed point at /api/release-notes/all", () => {
    for (const project of builtInProjects) {
      if (project.releaseNotesUrl) expect(project.releaseNotesUrl).toMatch(/^https:\/\/[^/]+\/api\/release-notes\/all$/);
    }
    expect(builtInProjects.filter((p) => p.releaseNotesUrl).map((p) => p.slug)).toEqual(expect.arrayContaining(["kalamari-arts", "scriptovernovel-music"]));
  });

  it("experience placeholders are drafts, so they never reach the site", () => {
    for (const item of builtInExperience) {
      if (/placeholder/i.test(item.summary)) expect(item.published).toBe(false);
    }
  });

  it("services use known icons; skills have unique ids", () => {
    for (const service of builtInServices) expect(ICON_NAMES).toContain(service.icon);
    expect(unique(builtInSkills.map((s) => s.id))).toBe(true);
  });
});
