import { describe, expect, it } from "vitest";
import { builtInSite } from "@/content/site";
import { parseSiteSettings, siteSettingsSchema } from "@/lib/content/site";
import type { Door } from "./doors";
import { doorPlacement, ROOM } from "./layout";
import {
  CARD_WIDTH,
  angleOfPoint,
  autoCardAngle,
  cardAngle,
  cardPlacement,
  cardSize,
  clampCardHeight,
  completeDoorStyles,
  doorsUnderCard,
  isDefaultDoorStyle,
  styleDoors,
  toDegrees,
} from "./scene";
import { CALLING_CARD_DEFAULTS, DEFAULT_DOOR_STYLE, DEFAULT_LOCKED_MESSAGE } from "./settings";

const door = (slug: string, extra: Partial<Door> = {}): Door => ({
  slug,
  name: slug,
  tagline: `${slug}'s tagline`,
  description: `${slug}'s tagline`,
  status: "LIVE",
  accentColor: "#7AD6FA",
  version: "v1.0",
  href: `https://${slug}.example`,
  external: true,
  comingSoon: false,
  locked: false,
  lockedMessage: "",
  maintenance: false,
  ...extra,
});

describe("the Scene editor's door looks (v1.5)", () => {
  it("lays a door's own colour, words and lock over its project's, and leaves the others alone", () => {
    const [a, b] = styleDoors([door("a"), door("b")], {
      a: { color: "#FF0000", description: "Walk in", locked: true, lockedMessage: "" },
    });
    expect(a).toMatchObject({ accentColor: "#FF0000", description: "Walk in", locked: true, lockedMessage: DEFAULT_LOCKED_MESSAGE, tagline: "a's tagline" });
    expect(b).toEqual(door("b"));
    // null = the project's; "" = no words at all.
    const [c] = styleDoors([door("c")], { c: { ...DEFAULT_DOOR_STYLE, description: "" } });
    expect(c.description).toBe("");
    expect(c.accentColor).toBe("#7AD6FA");
  });

  it("says a locked door's own message, and drops the message from an open one", () => {
    expect(styleDoors([door("a")], { a: { ...DEFAULT_DOOR_STYLE, locked: true, lockedMessage: "  Back on Monday " } })[0].lockedMessage).toBe("Back on Monday");
    expect(styleDoors([door("a")], { a: { ...DEFAULT_DOOR_STYLE, lockedMessage: "Back on Monday" } })[0].lockedMessage).toBe("");
  });

  it("knows a style that changes nothing, and fills in fields a stored style lacks", () => {
    expect(isDefaultDoorStyle(DEFAULT_DOOR_STYLE)).toBe(true);
    expect(isDefaultDoorStyle({ ...DEFAULT_DOOR_STYLE, locked: true })).toBe(false);
    expect(completeDoorStyles({ a: { locked: true } })).toEqual({ a: { ...DEFAULT_DOOR_STYLE, locked: true } });
    expect(completeDoorStyles("nope")).toBe("nope");
  });
});

describe("the Calling Card on the round wall (v1.5)", () => {
  const angles = (n: number) => Array.from({ length: n }, (_, i) => doorPlacement(i, n).angle);

  it("hangs between the first two doors by itself, and opposite a lone door", () => {
    expect(toDegrees(autoCardAngle(angles(5)))).toBeCloseTo(36, 6);
    expect(toDegrees(autoCardAngle(angles(4)))).toBeCloseTo(45, 6);
    expect(toDegrees(autoCardAngle(angles(1)))).toBeCloseTo(180, 6);
    expect(autoCardAngle([])).toBe(0);
    // Uneven doors (0°, 30°, 60°): the widest gap (60° → 360°) wins, and its middle is 210°.
    expect(toDegrees(autoCardAngle([0, Math.PI / 6, Math.PI / 3]))).toBeCloseTo(210, 6);
    expect(cardAngle({ ...CALLING_CARD_DEFAULTS, angle: 90 }, angles(5))).toBeCloseTo(Math.PI / 2, 9);
  });

  it("never pokes into the wall: its edges stay proud of the curve at any size", () => {
    for (const scale of [0.4, 1, 2.5]) {
      const width = CARD_WIDTH * scale;
      const place = cardPlacement(Math.PI / 3, 1.6, width, ROOM.radius);
      const edge = Math.hypot(place.distance, width / 2);
      expect(edge).toBeLessThan(ROOM.radius);
      expect(edge).toBeGreaterThan(ROOM.radius - 0.1);
      // It faces the middle, like a door at that angle.
      expect(place.rotationY).toBeCloseTo(-Math.PI / 3, 9);
    }
  });

  it("takes its picture's shape, and stays between the floor and the top of the wall", () => {
    expect(cardSize(2, 1)).toEqual({ width: CARD_WIDTH, height: CARD_WIDTH / 2 });
    expect(cardSize(Number.NaN, 1).height).toBeCloseTo(1); // unknown shape: a business card's
    const tall = cardSize(0.5, 2.5).height; // 8.75 m: taller than the wall
    expect(clampCardHeight(1, tall, ROOM.height)).toBe(ROOM.height / 2);
    expect(clampCardHeight(0.2, 1, ROOM.height)).toBeCloseTo(0.85, 6); // its label needs the room under it
    expect(clampCardHeight(9, 1, ROOM.height)).toBeCloseTo(ROOM.height - 0.58, 6);
  });

  it("knows which doors the card would cover (the editor warns)", () => {
    const five = angles(5); // 0°, 72°, 144°, 216°, 288°
    expect(doorsUnderCard(autoCardAngle(five), CARD_WIDTH, five, ROOM.radius)).toEqual([]); // between the first two: clear
    expect(doorsUnderCard((63.5 * Math.PI) / 180, CARD_WIDTH * 1.4, five, ROOM.radius)).toEqual([1]); // over the second door
    expect(doorsUnderCard((350 * Math.PI) / 180, CARD_WIDTH, five, ROOM.radius)).toEqual([0]); // across 0°
  });

  it("turns a point on the wall back into its angle (the editor's drag)", () => {
    for (const degrees of [0, 36, 90, 200, 359]) {
      const place = cardPlacement((degrees * Math.PI) / 180, 1.6, CARD_WIDTH, ROOM.radius);
      expect(toDegrees(angleOfPoint(place.x, place.z))).toBeCloseTo(degrees, 6);
    }
  });
});

describe("the Scene editor's settings", () => {
  const withMuseum = (museum: Record<string, unknown>) => siteSettingsSchema.safeParse({ ...builtInSite, museum: { ...builtInSite.museum, ...museum } }).success;

  it("ship with no door looks and the card placed automatically", () => {
    expect(builtInSite.museum.doors).toEqual({});
    expect(builtInSite.museum.callingCard).toEqual(CALLING_CARD_DEFAULTS);
    expect(builtInSite.person.callingCardFront).toBeNull();
  });

  it("check door looks and the card's place", () => {
    expect(withMuseum({ doors: { "kalamari-arts": { color: "#123456", description: "Hi", locked: true, lockedMessage: "Soon" } } })).toBe(true);
    expect(withMuseum({ doors: { "kalamari-arts": { color: "red", description: null, locked: false, lockedMessage: "" } } })).toBe(false);
    expect(withMuseum({ doors: { "Bad Slug!": DEFAULT_DOOR_STYLE } })).toBe(false);
    expect(withMuseum({ doors: { a: { ...DEFAULT_DOOR_STYLE, description: "x".repeat(161) } } })).toBe(false);
    expect(withMuseum({ callingCard: { enabled: true, angle: 400, height: 1.6, scale: 1 } })).toBe(false);
    expect(withMuseum({ callingCard: { enabled: true, angle: 90, height: 1.6, scale: 3 } })).toBe(false);
  });

  it("read settings saved before v1.5, and door looks missing a later field, without losing the section", () => {
    // As stored before v1.5: no `doors` or `callingCard` keys at all.
    const before: Record<string, unknown> = { ...builtInSite.museum, tools: { ...builtInSite.museum.tools, map: false } };
    delete before.doors;
    delete before.callingCard;
    const stored = { museum: before };
    const museum = parseSiteSettings(stored).museum;
    expect(museum.tools.map).toBe(false); // the owner's choice survives
    expect(museum.doors).toEqual({});
    expect(museum.callingCard).toEqual(CALLING_CARD_DEFAULTS);
    expect(parseSiteSettings({ museum: { doors: { a: { locked: true } } } }).museum.doors.a).toEqual({ ...DEFAULT_DOOR_STYLE, locked: true });
  });
});
