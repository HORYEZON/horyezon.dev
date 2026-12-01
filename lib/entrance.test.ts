import { describe, expect, it } from "vitest";
import { pixelGrid, shuffled } from "@/components/entrance/transition";
import { builtInSite } from "@/content/site";
import { parseSiteSettings, siteSettingsSchema } from "@/lib/content/site";
import { ENTRANCE_KEY, entranceBootstrap, shouldShowEntrance } from "./entrance";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36";
const check = (over: Partial<Parameters<typeof shouldShowEntrance>[0]> = {}) =>
  shouldShowEntrance({ mode: "splash", path: "/", search: "", userAgent: CHROME, seen: false, ...over });

describe("shouldShowEntrance", () => {
  it("shows on the home page to a visitor who hasn't been through it", () => {
    expect(check()).toBe(true);
  });

  it("stays away when off, on other pages, once seen, and from crawlers", () => {
    expect(check({ mode: "off" })).toBe(false);
    expect(check({ path: "/work" })).toBe(false);
    expect(check({ seen: true })).toBe(false);
    expect(check({ userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })).toBe(false);
    expect(check({ userAgent: "facebookexternalhit/1.1" })).toBe(false);
  });

  it("?entrance (the admin's Preview) shows it anywhere, seen or not, but never when off", () => {
    expect(check({ search: "?entrance", seen: true, path: "/about" })).toBe(true);
    expect(check({ search: "?a=1&entrance=1" })).toBe(true);
    expect(check({ search: "?entrances", seen: true })).toBe(false);
    expect(check({ search: "?entrance", mode: "off" })).toBe(false);
  });
});

describe("entranceBootstrap", () => {
  /** Runs the <head> script against a stand-in browser; true if it opened the Entrance. */
  function run(script: string, { path = "/", search = "", session = {}, local = {} }: { path?: string; search?: string; session?: Record<string, string>; local?: Record<string, string> } = {}) {
    const classes = new Set<string>();
    const storage = (store: Record<string, string>) => ({ getItem: (key: string) => store[key] ?? null });
    new Function("document", "location", "navigator", "sessionStorage", "localStorage", script)(
      { documentElement: { classList: { add: (name: string) => classes.add(name) } } },
      { pathname: path, search },
      { userAgent: CHROME },
      storage(session),
      storage(local)
    );
    return classes.has("entrance-open");
  }

  it("writes nothing while the Entrance is off", () => {
    expect(entranceBootstrap({ mode: "off", frequency: "session" })).toBe("");
  });

  it("opens it before the first paint, remembering it per session, per device, or not at all", () => {
    const session = entranceBootstrap({ mode: "splash", frequency: "session" });
    expect(run(session)).toBe(true);
    expect(run(session, { session: { [ENTRANCE_KEY]: "1" } })).toBe(false);
    expect(run(session, { local: { [ENTRANCE_KEY]: "1" } })).toBe(true);

    const device = entranceBootstrap({ mode: "foyer", frequency: "device" });
    expect(run(device, { local: { [ENTRANCE_KEY]: "1" } })).toBe(false);

    const everyVisit = entranceBootstrap({ mode: "splash", frequency: "visit" });
    expect(run(everyVisit, { session: { [ENTRANCE_KEY]: "1" }, local: { [ENTRANCE_KEY]: "1" } })).toBe(true);
    expect(run(everyVisit, { path: "/log" })).toBe(false);
  });
});

describe("the transitions' maths", () => {
  it("shuffles every square exactly once", () => {
    const order = shuffled(500);
    expect(order).toHaveLength(500);
    expect(new Set(order).size).toBe(500);
    expect(order).not.toEqual([...order].sort((a, b) => a - b)); // a real shuffle (1 in 500! it isn't)
  });

  it("sizes the pixel squares to the screen, never under 24 px", () => {
    expect(pixelGrid(1440, 900)).toEqual({ size: 38, cols: 38, rows: 24 });
    expect(pixelGrid(390, 844).size).toBe(24);
  });
});

describe("the entrance settings", () => {
  it("start off, and are filled in for settings saved before they existed", () => {
    expect(builtInSite.entrance.mode).toBe("off");
    const stored = { ...builtInSite } as Record<string, unknown>;
    delete stored.entrance;
    expect(parseSiteSettings(stored).entrance).toEqual(builtInSite.entrance);
  });

  it("take only the known modes, frequencies and effects, and a sane timer", () => {
    const withEntrance = (entrance: Partial<typeof builtInSite.entrance>) =>
      siteSettingsSchema.safeParse({ ...builtInSite, entrance: { ...builtInSite.entrance, ...entrance } }).success;
    expect(withEntrance({ mode: "foyer", effect: "iris", frequency: "device" })).toBe(true);
    expect(withEntrance({ mode: "portal" as never })).toBe(false);
    expect(withEntrance({ effect: "spin" as never })).toBe(false);
    expect(withEntrance({ autoSeconds: 60 })).toBe(false);
    expect(withEntrance({ button: " " })).toBe(false);
  });
});
