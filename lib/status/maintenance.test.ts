import { describe, expect, it } from "vitest";
import { newerVersion } from "@/lib/content/timeline";
import type { Door } from "@/lib/museum/doors";
import { MAINTENANCE_FALLBACK, maintenanceAt, parseMaintenanceFeed, withMaintenance } from "./maintenance";

const BASE = "https://kalamari.arts";
const door = (slug: string, href: string, extra: Partial<Door> = {}): Door => ({
  slug,
  name: slug,
  tagline: "",
  description: "",
  status: "LIVE",
  accentColor: "#7AD6FA",
  version: null,
  href,
  external: true,
  comingSoon: false,
  locked: false,
  lockedMessage: "",
  maintenance: false,
  ...extra,
});

describe("the products' maintenance (v1.6)", () => {
  it("reads a product's feed, dropping anything malformed", () => {
    expect(parseMaintenanceFeed({ enabled: true, message: "  Back   soon ", pages: [] })).toEqual({ enabled: true, message: "Back soon", pages: [] });
    expect(
      parseMaintenanceFeed({
        enabled: false,
        message: "",
        pages: [
          { key: "museum", label: "Digital Museum", paths: ["/gallery/museum"] },
          { key: "bad", paths: ["javascript:alert(1)", 42] },
          "nope",
        ],
      })?.pages
    ).toEqual([{ key: "museum", label: "Digital Museum", paths: ["/gallery/museum"] }]);
    expect(parseMaintenanceFeed({ message: "no switch" })).toBeNull();
    expect(parseMaintenanceFeed("<html>")).toBeNull();
  });

  it("knows when a door's destination is behind it: the whole site, or that page", () => {
    const whole = { enabled: true, message: "", pages: [] };
    const museumOnly = { enabled: false, message: "", pages: [{ key: "museum", label: "Museum", paths: ["/gallery/museum"] }] };
    expect(maintenanceAt(`${BASE}/gallery/museum`, BASE, whole)).toBe(true);
    expect(maintenanceAt(`${BASE}/gallery/museum?roomId=1`, BASE, museumOnly)).toBe(true);
    expect(maintenanceAt(`${BASE}/`, BASE, museumOnly)).toBe(false);
    expect(maintenanceAt(`${BASE}/gallery/museumx`, BASE, museumOnly)).toBe(false);
    // Another site's address (a door the owner pointed elsewhere) isn't this product's.
    expect(maintenanceAt("https://example.com/", BASE, whole)).toBe(false);
    expect(maintenanceAt(`${BASE}/`, BASE, undefined)).toBe(false);
  });

  it("locks the door with the product's words, and leaves the owner's own lock alone", () => {
    const states = { "kalamari-arts": { enabled: true, message: "Restocking the shop.", pages: [], base: BASE } };
    const [down, other, owners] = withMaintenance(
      [door("kalamari-arts", `${BASE}/`), door("kstudio", "https://kstudio.example/"), door("kalamari-arts", `${BASE}/`, { locked: true, lockedMessage: "Mine" })],
      states
    );
    expect(down).toMatchObject({ locked: true, maintenance: true, lockedMessage: "Restocking the shop." });
    expect(other.locked).toBe(false);
    expect(owners).toMatchObject({ locked: true, maintenance: false, lockedMessage: "Mine" });
    expect(withMaintenance([door("kalamari-arts", `${BASE}/`)], { "kalamari-arts": { ...states["kalamari-arts"], message: "" } })[0].lockedMessage).toBe(MAINTENANCE_FALLBACK);
  });
});

describe("the products' versions (v1.6)", () => {
  it("keeps the newer of the typed-in version and the newest release", () => {
    expect(newerVersion("v7.8", "v7.15")).toBe("v7.15");
    expect(newerVersion("v7.16", "v7.15")).toBe("v7.16"); // typed in ahead of its release note
    expect(newerVersion(null, "v6.31")).toBe("v6.31");
    expect(newerVersion("v1.30", null)).toBe("v1.30");
    expect(newerVersion(null, null)).toBeNull();
  });
});
