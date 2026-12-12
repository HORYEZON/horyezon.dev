/**
 * lib/content/timeline.ts — reads release headings out of a product's
 * Docs/Progress_Timeline.md (scripts/import-timelines.ts).
 *
 * The three products write their headings three ways, and all three are read:
 *
 *   "## November 29, 2026 — v7.8 (Digital Museum: the About room's …)"
 *   "## September 20, 2026 — v1.0 · was v0.1"
 *   "## 2026-11-29 — v1.30 Multiplayer: guests see each other…"
 *
 * A heading with no title of its own takes the first bold line under it, or
 * failing that the first line of its first bullet, so every entry reads as a
 * sentence. Headings without a version (Backlog, Future Feature) are skipped,
 * and a version that appears twice keeps its better (longer) title.
 */

export type TimelineRelease = {
  version: string;
  /** ISO date-time, midnight UTC of the heading's day. */
  shippedAt: string;
  title: string;
  /** Stable for upserts: "timeline:v7.8". */
  externalId: string;
};

const HEADING = /^## (.+?) [—–-] (v\d+(?:\.\d+)*)\b(.*)$/;
const MAX_TITLE = 200;

/** "**Bold** text with `code` and [links](x)" → plain text. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(text: string): string {
  if (text.length <= MAX_TITLE) return text;
  const cut = text.slice(0, MAX_TITLE);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

/** The title inside the heading line, if it has one. */
function titleFromHeading(rest: string): string {
  let text = rest.replace(/·\s*was\s+v[\d.]+/i, "").trim();
  const bracketed = text.match(/^\((.*)\)\s*$/);
  if (bracketed) text = bracketed[1];
  return plainText(text.replace(/^[:\-—–]\s*/, ""));
}

/** A title from the entry's body: its first bold phrase, or its first bullet's first sentence. */
function titleFromBody(lines: string[]): string {
  for (const line of lines) {
    const bold = line.match(/\*\*(.+?)\*\*/);
    if (bold && plainText(bold[1]).length > 12) return plainText(bold[1]).replace(/[.:]$/, "");
  }
  const bullet = lines.find((line) => /^\s*[-*] /.test(line));
  if (bullet) return plainText(bullet.replace(/^\s*[-*] /, "")).split(/(?<=\.)\s/)[0].replace(/\.$/, "");
  return "";
}

export function parseTimeline(markdown: string): TimelineRelease[] {
  const lines = markdown.split("\n");
  const releases = new Map<string, TimelineRelease>();
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(HEADING);
    if (!match) continue;
    const [, dateText, version, rest] = match;
    const date = new Date(`${dateText.trim()} UTC`);
    if (Number.isNaN(date.getTime())) continue;
    let title = titleFromHeading(rest);
    if (!title) {
      const body: string[] = [];
      for (let j = i + 1; j < lines.length && !lines[j].startsWith("## "); j++) body.push(lines[j]);
      title = titleFromBody(body);
    }
    const release: TimelineRelease = {
      version,
      shippedAt: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())).toISOString(),
      title: shorten(title || `Release ${version}`),
      externalId: `timeline:${version}`,
    };
    const seen = releases.get(version);
    if (!seen || release.title.length > seen.title.length) releases.set(version, release);
  }
  // Newest first.
  return [...releases.values()].sort((a, b) => b.shippedAt.localeCompare(a.shippedAt) || compareVersions(b.version, a.version));
}

/** The newer of two versions ("v7.15" over "v7.8"); either may be missing. On a tie, `a`. */
export function newerVersion(a: string | null, b: string | null): string | null {
  if (!a) return b || null;
  if (!b) return a;
  return compareVersions(b, a) > 0 ? b : a;
}

/** "v7.10" after "v7.9". */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, "").split(".").map(Number);
  const pb = b.replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff) return diff;
  }
  return 0;
}
