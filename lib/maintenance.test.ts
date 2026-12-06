import { describe, expect, it } from "vitest";
import { ALL_PAGES } from "@/lib/site-nav";
import {
  DEFAULT_MAINTENANCE_SETTINGS,
  MAINTENANCE_PAGES,
  entranceAllowed,
  listPageLabels,
  maintenancePageFor,
  sanitizeMaintenanceMessage,
  sanitizeMaintenancePages,
} from "./maintenance";

describe("maintenance mode (v1.4)", () => {
  it("has a switch for every public page, each key once", () => {
    const keys = MAINTENANCE_PAGES.map((page) => page.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const page of ALL_PAGES) expect(maintenancePageFor(page.href), page.href).not.toBeNull();
  });

  it("finds the page an address belongs to, pages under it included", () => {
    expect(maintenancePageFor("/")?.key).toBe("home");
    expect(maintenancePageFor("/work/kstudio")?.key).toBe("work");
    expect(maintenancePageFor("/play/stack-sort")?.key).toBe("arcade");
    expect(maintenancePageFor("/museum")?.key).toBe("museum");
    // "/" covers only the home page, and a lookalike prefix isn't a page under another.
    expect(maintenancePageFor("/admin")).toBeNull();
    expect(maintenancePageFor("/workshop")).toBeNull();
  });

  it("keeps known page keys once, in the list's order, and trims the message", () => {
    expect(sanitizeMaintenancePages(["status", "x", "home", "status"])).toEqual(["home", "status"]);
    expect(sanitizeMaintenancePages("home")).toEqual([]);
    expect(sanitizeMaintenanceMessage(`  ${"a".repeat(500)}  `)).toHaveLength(400);
    expect(sanitizeMaintenanceMessage(42)).toBe("");
  });

  it("says what's offline in a sentence", () => {
    expect(listPageLabels(["merch"])).toBe("Merch");
    expect(listPageLabels(["merch", "status"])).toBe("Merch and Status");
    expect(listPageLabels(["gear", "merch", "status"])).toBe("Gear, Merch and Status");
  });

  it("keeps the Entrance away while the site or the home page is offline", () => {
    expect(entranceAllowed(DEFAULT_MAINTENANCE_SETTINGS)).toBe(true);
    expect(entranceAllowed({ enabled: true, pages: [] })).toBe(false);
    expect(entranceAllowed({ enabled: false, pages: ["home"] })).toBe(false);
    expect(entranceAllowed({ enabled: false, pages: ["merch"] })).toBe(true);
  });
});
