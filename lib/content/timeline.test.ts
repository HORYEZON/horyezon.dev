/**
 * The three ways the products write a release heading, and the page shaping
 * for /work/<slug>/releases.
 */
import { describe, expect, it } from "vitest";
import { compareReleases, groupReleasesByYear, releaseSpan } from "./release-notes";
import { compareVersions, parseTimeline, plainText } from "./timeline";
import type { ShipLogEntry } from "./types";

const TIMELINE = `# Progress Timeline

## Backlog
- not a release

## November 29, 2026 — v7.8 (Digital Museum: the About room's **Calling Card** flips)
- details

## 2026-11-29 — v1.30 Multiplayer: guests see each other
- details

## September 20, 2026 — v1.0 · was v0.1

**The first public release of the gallery.**
- a bullet

## August 4, 2026 — v0.9

- Gallery grid. Then more text.

## August 3, 2026 — v0.8

## August 2, 2026 — v0.8 (A longer title for the same version)
`;

describe("parseTimeline", () => {
  const releases = parseTimeline(TIMELINE);
  const byVersion = new Map(releases.map((release) => [release.version, release]));

  it("reads all three heading styles and skips headings without a version", () => {
    expect(releases.map((release) => release.version).sort(compareVersions)).toEqual(["v0.8", "v0.9", "v1.0", "v1.30", "v7.8"]);
  });

  it("takes the title from the brackets, the rest of the line, the first bold line or the first bullet", () => {
    expect(byVersion.get("v7.8")?.title).toBe("Digital Museum: the About room's Calling Card flips");
    expect(byVersion.get("v1.30")?.title).toBe("Multiplayer: guests see each other");
    expect(byVersion.get("v1.0")?.title).toBe("The first public release of the gallery");
    expect(byVersion.get("v0.9")?.title).toBe("Gallery grid");
  });

  it("keeps the better title of a version written twice", () => {
    expect(byVersion.get("v0.8")?.title).toBe("A longer title for the same version");
  });

  it("dates each release at midnight UTC of its day, keyed for upserts, newest first", () => {
    expect(byVersion.get("v1.30")).toMatchObject({ shippedAt: "2026-11-29T00:00:00.000Z", externalId: "timeline:v1.30" });
    expect(byVersion.get("v1.0")?.shippedAt).toBe("2026-09-20T00:00:00.000Z");
    const dates = releases.map((release) => release.shippedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("names a release with nothing to go on after its version", () => {
    expect(parseTimeline("## May 1, 2026 — v2.0\n")[0].title).toBe("Release v2.0");
  });
});

describe("timeline helpers", () => {
  it("plainText drops markdown", () => {
    expect(plainText("**Bold** `code` and [a link](https://x.y)  _here_")).toBe("Bold code and a link here");
  });

  it("compareVersions orders numerically", () => {
    expect(["v7.10", "v7.9", "v7.9.1", "v10.0"].sort(compareVersions)).toEqual(["v7.9", "v7.9.1", "v7.10", "v10.0"]);
  });
});

describe("the release notes page", () => {
  const entry = (id: string, version: string, shippedAt: string): ShipLogEntry => ({
    id,
    projectSlug: "kalamari-arts",
    version,
    title: id,
    body: "",
    url: null,
    shippedAt,
    category: "",
    published: true,
  });
  const entries = [
    entry("c", "v2.0", "2027-01-02T00:00:00.000Z"),
    entry("b2", "v1.1", "2026-12-01T00:00:00.000Z"),
    entry("b1", "v1.1", "2026-11-30T00:00:00.000Z"),
    entry("a", "v1.0", "2026-08-04T00:00:00.000Z"),
  ];

  it("groups by year, newest first, and anchors each version once", () => {
    const years = groupReleasesByYear(entries);
    expect(years.map((year) => year.year)).toEqual(["2027", "2026"]);
    expect(years[1].entries.map((e) => [e.id, e.anchor])).toEqual([
      ["b2", "v1.1"],
      ["b1", null],
      ["a", "v1.0"],
    ]);
  });

  it("orders a busy day by version, newest first", () => {
    const sameDay = [entry("x", "v7.8", "2026-11-29T00:00:00.000Z"), entry("y", "v7.10", "2026-11-29T00:00:00.000Z"), entry("z", "v7.9", "2026-11-29T00:00:00.000Z"), entry("w", "v1.0", "2026-11-30T00:00:00.000Z")];
    expect([...sameDay].sort(compareReleases).map((e) => e.version)).toEqual(["v1.0", "v7.10", "v7.9", "v7.8"]);
  });

  it("spans the first release to the latest", () => {
    expect(releaseSpan(entries)).toMatchObject({ first: { id: "a" }, latest: { id: "c" } });
    expect(releaseSpan([])).toBeNull();
  });
});
