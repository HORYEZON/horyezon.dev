/**
 * The release notes sync: reading a product's feed, deciding what to add
 * and update (the owner always wins), and marking the owner's edits.
 */
import { describe, expect, it } from "vitest";
import { fetchFeed, normalizeVersion, parseFeed, type FeedNote } from "./feed";
import { markCustomized, planSync, shipDay, type ExistingRelease } from "./plan";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function note(id: string, version: string | null, published: string, extra: Partial<FeedNote> = {}): FeedNote {
  return {
    id,
    title: `Note ${id}`,
    body: `Body ${id}`,
    category: "Digital Museum",
    version,
    publishedAt: new Date(published),
    updatedAt: new Date(published),
    ...extra,
  };
}

function row(id: string, extra: Partial<ExistingRelease> = {}): ExistingRelease {
  return {
    id,
    externalId: null,
    version: "",
    source: "manual",
    customized: false,
    deletedAt: null,
    title: id,
    body: "",
    category: "",
    shippedAt: day("2026-11-01"),
    ...extra,
  };
}

const imported = (version: string, extra: Partial<ExistingRelease> = {}) =>
  row(`imp-${version}`, { externalId: `timeline:${version}`, version, source: "import", ...extra });

describe("parseFeed", () => {
  it("keeps good notes, cleans them, and counts the rest", () => {
    const { notes, dropped } = parseFeed({
      notes: [
        { id: "a", title: "  The Graffiti\nRoom ", body: "Spray it.\r\nIn the museum.", category: "Digital Museum", version: "7.9", publishedAt: "2026-11-29T05:00:00.000Z", updatedAt: "2026-11-30T01:00:00.000Z" },
        { id: "b", title: "No version", body: null, category: null, version: null, publishedAt: "2026-11-20T00:00:00Z" },
        { id: "c", title: "", publishedAt: "2026-11-20T00:00:00Z" }, // no title
        { id: "d", title: "Bad date", publishedAt: "yesterday" },
        { id: "a", title: "Duplicate id", publishedAt: "2026-11-20T00:00:00Z" },
        "not a note",
      ],
    });
    expect(dropped).toBe(4);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatchObject({ id: "a", title: "The Graffiti Room", body: "Spray it.\nIn the museum.", version: "v7.9" });
    expect(notes[0].updatedAt.toISOString()).toBe("2026-11-30T01:00:00.000Z");
    // No updatedAt: the publish time stands in.
    expect(notes[1]).toMatchObject({ body: "", category: "", version: null });
    expect(notes[1].updatedAt).toEqual(notes[1].publishedAt);
  });

  it("cuts text to the ship log's limits", () => {
    const { notes } = parseFeed({ notes: [{ id: "x", title: "t".repeat(500), body: "b".repeat(9000), category: "c".repeat(90), version: "v1", publishedAt: "2026-01-01T00:00:00Z" }] });
    expect(notes[0].title).toHaveLength(240);
    expect(notes[0].body).toHaveLength(5000);
    expect(notes[0].category).toHaveLength(40);
  });

  it("refuses something that isn't a feed", () => {
    expect(() => parseFeed({ items: [] })).toThrow(/notes/);
    expect(() => parseFeed(null)).toThrow();
  });

  it("normalizes versions", () => {
    expect(normalizeVersion(" 7.9 ")).toBe("v7.9");
    expect(normalizeVersion("v6.15")).toBe("v6.15");
    expect(normalizeVersion("")).toBeNull();
    expect(normalizeVersion(null)).toBeNull();
  });
});

describe("fetchFeed", () => {
  const answer = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;

  it("reads a feed", async () => {
    const result = await fetchFeed("https://kalamari.example/api/release-notes/all", answer(JSON.stringify({ notes: [{ id: "a", title: "A", publishedAt: "2026-11-29T00:00:00Z" }] })));
    expect(result.notes.map((n) => n.id)).toEqual(["a"]);
  });

  it("says plainly what went wrong", async () => {
    await expect(fetchFeed("https://x.example/feed", answer("nope", 404))).rejects.toThrow("HTTP 404");
    await expect(fetchFeed("https://x.example/feed", answer("<html>"))).rejects.toThrow(/isn't JSON/);
    await expect(fetchFeed("ftp://x.example/feed", answer("{}"))).rejects.toThrow(/https/);
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(fetchFeed("https://x.example/feed", down)).rejects.toThrow(/No answer/);
  });
});

describe("planSync", () => {
  it("adds a note nobody has seen, keyed by its id, on its Manila day", () => {
    // 17:30 UTC on the 29th is 1:30 a.m. on the 30th in Manila.
    const plan = planSync([], [note("n1", null, "2026-11-29T17:30:00.000Z")]);
    expect(plan.create).toEqual([
      { externalId: "note:n1", title: "Note n1", body: "Body n1", category: "Digital Museum", version: "", shippedAt: day("2026-11-30") },
    ]);
    expect(plan.update).toEqual([]);
  });

  it("lets a note take over its version's imported release, so the version shows once", () => {
    const plan = planSync([imported("v7.9"), imported("v7.8")], [note("n1", "v7.9", "2026-11-29T05:00:00Z")]);
    expect(plan.create).toEqual([]);
    expect(plan.update).toEqual([
      {
        id: "imp-v7.9",
        data: { externalId: "note:n1", source: "sync", title: "Note n1", body: "Body n1", category: "Digital Museum", version: "v7.9", shippedAt: day("2026-11-29") },
      },
    ]);
  });

  it("adds a second note for the same version beside the first", () => {
    const plan = planSync([imported("v7.9")], [note("late", "v7.9", "2026-11-30T05:00:00Z"), note("early", "v7.9", "2026-11-29T05:00:00Z")]);
    // The earliest note takes the imported release; the other is added.
    expect(plan.update.map((u) => [u.id, u.data.externalId])).toEqual([["imp-v7.9", "note:early"]]);
    expect(plan.create.map((c) => c.externalId)).toEqual(["note:late"]);
  });

  it("updates a copy when its note changed, and leaves an unchanged one alone", () => {
    const copy = row("copy", { externalId: "note:n1", source: "sync", version: "v7.9", title: "Note n1", body: "Body n1", category: "Digital Museum", shippedAt: day("2026-11-29") });
    expect(planSync([copy], [note("n1", "v7.9", "2026-11-29T05:00:00Z")])).toMatchObject({ unchanged: 1, update: [], create: [] });
    const changed = planSync([copy], [note("n1", "v7.9", "2026-11-29T05:00:00Z", { title: "Better title" })]);
    expect(changed.update).toEqual([{ id: "copy", data: expect.objectContaining({ title: "Better title" }) }]);
    expect(changed.update[0].data).not.toHaveProperty("source");
  });

  it("never touches what the owner edited or put in the Trash", () => {
    const edited = row("e", { externalId: "note:n1", source: "sync", customized: true });
    const trashed = row("t", { externalId: "note:n2", source: "sync", deletedAt: new Date() });
    const plan = planSync([edited, trashed], [note("n1", null, "2026-11-29T00:00:00Z"), note("n2", null, "2026-11-29T00:00:00Z")]);
    expect(plan.update).toEqual([]);
    expect(plan.create).toEqual([]);
    expect(plan.skipped).toEqual([
      { noteId: "n1", reason: "edited here" },
      { noteId: "n2", reason: "in the Trash" },
    ]);
  });

  it("doesn't add a second copy of a version the owner wrote, edited or trashed", () => {
    const plan = planSync(
      [row("m", { version: "v7.10" }), imported("v7.9", { customized: true }), imported("v7.8", { deletedAt: new Date() })],
      [note("a", "v7.10", "2026-12-01T00:00:00Z"), note("b", "v7.9", "2026-11-29T00:00:00Z"), note("c", "v7.8", "2026-11-28T00:00:00Z")]
    );
    expect(plan.create).toEqual([]);
    expect(plan.update).toEqual([]);
    expect(plan.skipped).toEqual([
      { noteId: "c", reason: "in the Trash" },
      { noteId: "b", reason: "edited here" },
      { noteId: "a", reason: "written here" },
    ]);
  });
});

describe("markCustomized", () => {
  const before = { source: "sync", title: "Note", body: "", version: "v7.9", category: "Gallery", url: null, projectSlug: "kalamari-arts", shippedAt: day("2026-11-29"), customized: false };
  const form = { ...before, shippedAt: day("2026-11-29") };

  it("marks an imported or synced release as the owner's when its content changes", () => {
    expect(markCustomized(before, { ...form, title: "My words" })).toMatchObject({ customized: true, title: "My words" });
    expect(markCustomized({ ...before, source: "import" }, { ...form, shippedAt: day("2026-11-28") })).toMatchObject({ customized: true });
  });

  it("lets the owner hand it back: switching Keep my edits off and changing nothing else", () => {
    expect(markCustomized({ ...before, customized: true }, { ...form, url: "", customized: false })).toMatchObject({ customized: false });
  });

  it("isn't an edit: the published switch, or the same day at another hour", () => {
    expect(markCustomized(before, { published: false })).toEqual({ published: false });
    expect(markCustomized({ ...before, shippedAt: new Date("2026-11-29T08:00:00Z") }, form)).not.toHaveProperty("customized", true);
  });

  it("leaves releases written here as they are", () => {
    expect(markCustomized({ ...before, source: "manual" }, { title: "Edit" })).toEqual({ title: "Edit" });
  });
});

describe("shipDay", () => {
  it("is the Manila calendar day, at midnight UTC", () => {
    expect(shipDay(new Date("2026-11-29T15:59:00Z")).toISOString()).toBe("2026-11-29T00:00:00.000Z");
    expect(shipDay(new Date("2026-11-29T16:00:00Z")).toISOString()).toBe("2026-11-30T00:00:00.000Z");
  });
});
