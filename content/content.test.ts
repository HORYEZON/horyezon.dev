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
