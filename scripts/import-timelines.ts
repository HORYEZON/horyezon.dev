/**
 * scripts/import-timelines.ts — every release from v1.0 on, from the
 * products' own Docs/Progress_Timeline.md, into content/release-history.json.
 *
 *   yarn releases:import
 *
 * Reads the sibling repos (../kalamari.arts, ../scriptovernovel.music,
 * ../kstudio) from git — never a database: each repo's origin/main as of its
 * last `git fetch` (a local checkout can lag behind what was pushed from a
 * worktree), or the file on disk when there's no origin. Each release
 * heading becomes one short entry: the version, the date, and a title a
 * visitor can read:
 *
 *   "## November 29, 2026 — v7.8 (Digital Museum: …)"   → the part in brackets
 *   "## 2026-11-29 — v1.30 Multiplayer: guests …"         → the rest of the line
 *   "## August 4, 2026 — v1.0"                            → the first bold line below it
 *
 * The site's built-in ship log (content/ship-log.ts) merges these under the
 * hand-written entries, and the seed loads them. Run it again whenever a
 * product's timeline grows (the sync covers new notes from then on).
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseTimeline } from "../lib/content/timeline";

const ROOT = path.resolve(__dirname, "..");

const TIMELINE = "Docs/Progress_Timeline.md";

const SOURCES: Array<{ projectSlug: string; repo: string }> = [
  { projectSlug: "kalamari-arts", repo: "../kalamari.arts" },
  { projectSlug: "scriptovernovel-music", repo: "../scriptovernovel.music" },
  { projectSlug: "kstudio", repo: "../kstudio" },
];

/** The timeline as pushed (origin/main), else as checked out. */
function readTimeline(repo: string): { text: string; from: string } {
  const dir = path.join(ROOT, repo);
  try {
    const text = execFileSync("git", ["-C", dir, "show", `origin/main:${TIMELINE}`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
    return { text, from: "origin/main" };
  } catch {
    return { text: readFileSync(path.join(dir, TIMELINE), "utf8"), from: "the working copy" };
  }
}

const all = SOURCES.flatMap(({ projectSlug, repo }) => {
  const { text, from } = readTimeline(repo);
  const entries = parseTimeline(text);
  console.log(`${projectSlug}: ${entries.length} releases (${entries.at(-1)?.version} … ${entries[0]?.version}), from ${from}`);
  return entries.map((entry) => ({ projectSlug, ...entry }));
});

writeFileSync(path.join(ROOT, "content/release-history.json"), `${JSON.stringify(all, null, 1)}\n`);
console.log(`Wrote content/release-history.json: ${all.length} releases.`);
