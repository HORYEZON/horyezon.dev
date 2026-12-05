/**
 * lib/museum/hud.test.ts — the Museum Room's visitor tools (v1.3): the M map's
 * reading of the other museums' feeds, the `museum` settings section (and
 * how stored settings fill in new fields), Filter Vision's looks, and the
 * saved photo's name.
 */
import { describe, expect, it } from "vitest";
import { builtInSite } from "@/content/site";
import { mergeOverDefaults, parseSiteSettings, siteSettingsSchema } from "@/lib/content/site";
import { parseRoomFeed } from "./map";
import { DEFAULT_MUSEUM_SETTINGS, LIGHT_PRESETS } from "./settings";
import { BUILT_IN_FILTER_IDS, customFilterCss, resolveVisionFilters, sanitizeVisionFilterConfig } from "./visionFilters";
import { photoFileName } from "./watermark";

const BASE = "https://kalamari-arts.vercel.app";

describe("the M map's reading of a museum's feed", () => {
  it("turns each open room into a link that lands in it", () => {
    const feed = { enabled: true, rooms: [{ id: "room_hall", name: "Main Hall", roomType: "MAIN_HALL", floor: 0 }, { id: "c1", name: " Collections ", roomType: "GALLERY", floor: 1 }] };
    expect(parseRoomFeed(feed, BASE, "/gallery/museum")).toEqual({
      enabled: true,
      rooms: [
        { id: "room_hall", name: "Main Hall", roomType: "MAIN_HALL", floor: 0, href: `${BASE}/gallery/museum?roomId=room_hall` },
        { id: "c1", name: "Collections", roomType: "GALLERY", floor: 1, href: `${BASE}/gallery/museum?roomId=c1` },
      ],
    });
  });

  it("drops anything malformed, and trusts no id that could break the link", () => {
    const feed = { enabled: true, rooms: [{ id: "a b", name: "Spaces" }, { id: "x", name: "" }, null, "nope", { id: "ok", name: "Fine", floor: 99 }] };
    const { rooms } = parseRoomFeed(feed, BASE, "/gallery/museum");
    expect(rooms).toHaveLength(1);
    expect(rooms[0]).toMatchObject({ id: "ok", roomType: "GALLERY", floor: 0 });
  });

  it("lists nothing for a closed museum or a feed that isn't one", () => {
    expect(parseRoomFeed({ enabled: false, rooms: [{ id: "a", name: "A" }] }, BASE, "/gallery/museum")).toEqual({ enabled: false, rooms: [] });
    expect(parseRoomFeed("<html>", BASE, "/gallery/museum")).toEqual({ enabled: false, rooms: [] });
  });
});

describe("the museum settings section", () => {
  it("is there, with every tool on, for settings saved before it existed", () => {
    const settings = parseSiteSettings({ person: { title: "Engineer" } });
    expect(settings.museum).toEqual(DEFAULT_MUSEUM_SETTINGS);
    expect(siteSettingsSchema.safeParse(builtInSite).success).toBe(true);
  });

  it("keeps the owner's choices and fills in a tool or field added later", () => {
    const stored = { museum: { tools: { map: false }, minimap: { width: 260 }, defaultLight: "light" } };
    const settings = parseSiteSettings(stored);
    expect(settings.museum.tools.map).toBe(false);
    expect(settings.museum.tools.filters).toBe(true);
    expect(settings.museum.minimap.width).toBe(260);
    expect(settings.museum.minimap.height).toBe(DEFAULT_MUSEUM_SETTINGS.minimap.height);
    expect(settings.museum.defaultLight).toBe("light");
  });

  it("merges nested objects field by field and replaces lists whole", () => {
    expect(mergeOverDefaults({ a: { b: 1, c: 2 }, list: [1, 2] }, { a: { c: 3 }, list: [9] })).toEqual({ a: { b: 1, c: 3 }, list: [9] });
    expect(mergeOverDefaults({ a: 1 }, "not an object")).toBe("not an object");
  });

  it("refuses a minimap outside its limits or a colour that isn't one", () => {
    const withMap = (minimap: object) =>
      siteSettingsSchema.safeParse({ ...builtInSite, museum: { ...DEFAULT_MUSEUM_SETTINGS, minimap: { ...DEFAULT_MUSEUM_SETTINGS.minimap, ...minimap } } }).success;
    expect(withMap({})).toBe(true);
    expect(withMap({ width: 50 })).toBe(false);
    expect(withMap({ playerColor: "green" })).toBe(false);
  });

  it("has a full light preset for each mode", () => {
    for (const preset of Object.values(LIGHT_PRESETS)) expect(preset.fog[0]).toBeLessThan(preset.fog[1]);
  });
});

describe("Filter Vision", () => {
  it("cycles the built-ins the admin left on, then their own looks", () => {
    const config = sanitizeVisionFilterConfig({ enabledBuiltIns: ["noir", "gone"], custom: [{ id: "custom-a", label: "Teal", color: "#00ffcc", intensity: 1, brightness: 1 }] });
    expect(resolveVisionFilters(config).map((f) => f.id)).toEqual(["noir", "custom-a"]);
    expect(sanitizeVisionFilterConfig(null).enabledBuiltIns).toEqual(BUILT_IN_FILTER_IDS);
  });

  it("turns an admin colour into a CSS filter a 2D canvas can take too", () => {
    expect(customFilterCss({ id: "custom-a", label: "Red", color: "#ff0000", intensity: 1, brightness: 1 })).toBe("grayscale(1) sepia(1) hue-rotate(-40deg) saturate(3.50) brightness(1.00)");
  });
});

it("names a saved photo after the moment it was taken", () => {
  expect(photoFileName(new Date(2026, 11, 5, 9, 7))).toBe("horyezon-museum-2026-12-05-0907.png");
});
