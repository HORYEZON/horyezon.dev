/**
 * With no DATABASE_URL (the test environment has none), every loader must
 * return the built-in content: the "site never goes down" promise.
 */
import { describe, expect, it } from "vitest";
import { builtInExperience } from "@/content/experience";
import { builtInProjects } from "@/content/projects";
import { builtInReleases } from "@/content/releases";
import { builtInSite } from "@/content/site";
import { parseMetrics } from "./mappers";
import {
  SHIP_LOG_LIMIT,
  loadExperience,
  loadProjectReleases,
  loadProjects,
  loadServices,
  loadShipLog,
  loadSiteSettings,
  loadSkills,
  loadTestimonials,
} from "./queries";

describe("loaders without a database", () => {
  it("serve the built-in site settings", async () => {
    expect(await loadSiteSettings()).toEqual(builtInSite);
  });

  it("serve published projects in sortOrder", async () => {
    const projects = await loadProjects();
    expect(projects.length).toBe(builtInProjects.filter((p) => p.published).length);
    const orders = projects.map((p) => p.sortOrder);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });

  it("leave draft experience out", async () => {
    const experience = await loadExperience();
    expect(experience.every((item) => item.published)).toBe(true);
    expect(experience.length).toBeLessThan(builtInExperience.length);
  });

  it("serve the whole ship log newest first, or the newest few", async () => {
    const log = await loadShipLog();
    const dates = log.map((entry) => entry.shippedAt);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(log).toHaveLength(builtInReleases().filter((entry) => entry.published).length);
    expect(log.length).toBeLessThan(SHIP_LOG_LIMIT);
    expect(await loadShipLog(5)).toEqual(log.slice(0, 5));
  });

  it("serve a product's whole history, public fields only", async () => {
    const releases = await loadProjectReleases("kalamari-arts");
    expect(releases.length).toBeGreaterThan(150);
    expect(releases.every((entry) => entry.projectSlug === "kalamari-arts")).toBe(true);
    expect(releases.at(-1)?.version).toBe("v1.0");
    expect(Object.keys(releases[0]).sort()).toEqual(["body", "category", "id", "projectSlug", "published", "shippedAt", "title", "url", "version"]);
    expect(await loadProjectReleases("no-such-project")).toEqual([]);
  });

  it("serve every other list without throwing", async () => {
    await expect(loadServices()).resolves.not.toHaveLength(0);
    await expect(loadSkills()).resolves.not.toHaveLength(0);
    await expect(loadTestimonials()).resolves.toEqual([]);
  });
});

describe("parseMetrics", () => {
  it("keeps { label, value } strings and drops anything else", () => {
    expect(
      parseMetrics([{ label: "Commits", value: "890+" }, { label: 3 }, null, "x", { label: "A", value: "B" }])
    ).toEqual([
      { label: "Commits", value: "890+" },
      { label: "A", value: "B" },
    ]);
    expect(parseMetrics("nope")).toEqual([]);
  });
});
