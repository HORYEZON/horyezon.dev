/**
 * lib/museum/scene.ts — the Scene editor's choices, applied to the Museum
 * Room (v1.5): each door's own colour, words and lock, and where the Calling
 * Card hangs on the round wall.
 *
 * The owner, 12/05–06/26: a "Museum Editor Scene" where clicking a door lets
 * him change its colours and description and set it inactive; and the
 * Calling Card (uploaded in Admin → Settings, as on kalamari.arts) hung in
 * the room, "editable sa Museum Editor Scene pwede resize". kalamari's own
 * editor places blocks on the four walls of a box room; this room is round,
 * so a placement here is an angle around the wall, a height and a size.
 *
 * Plain math and data (tested in scene.test.ts): the room
 * (components/museum) and the editor (components/admin/scene) both draw
 * what these functions say, so they can't disagree.
 */
import type { Door } from "./doors";
import { DEFAULT_DOOR_STYLE, DEFAULT_LOCKED_MESSAGE, type CallingCardPlacement, type DoorStyle } from "./settings";

const TAU = 2 * Math.PI;

/** An angle in [0, 2π). */
export const normalizeAngle = (angle: number) => ((angle % TAU) + TAU) % TAU;

export const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
export const toDegrees = (radians: number) => (normalizeAngle(radians) * 180) / Math.PI;

// ─── Doors ──────────────────────────────────────────────────────────────────

/** The doors with the Scene editor's looks laid over them (a door with no style of its own is left as it is). */
export function styleDoors(doors: Door[], styles: Record<string, DoorStyle>): Door[] {
  return doors.map((door) => {
    const style = styles[door.slug];
    if (!style) return door;
    return {
      ...door,
      accentColor: style.color ?? door.accentColor,
      description: style.description ?? door.description,
      locked: style.locked,
      lockedMessage: style.locked ? style.lockedMessage.trim() || DEFAULT_LOCKED_MESSAGE : "",
    };
  });
}

/** A style that changes nothing, which the editor drops instead of storing. */
export function isDefaultDoorStyle(style: DoorStyle): boolean {
  return style.color === null && style.description === null && !style.locked && style.lockedMessage.trim() === "";
}

/**
 * Stored door styles with any missing field filled in (a field added in a
 * later version), so one older entry never fails the whole `museum` section
 * back to its defaults. Anything that isn't an object is left for the schema
 * to refuse.
 */
export function completeDoorStyles(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([slug, style]) => [slug, style && typeof style === "object" && !Array.isArray(style) ? { ...DEFAULT_DOOR_STYLE, ...style } : style])
  );
}

// ─── The Calling Card ───────────────────────────────────────────────────────

/** The card's width at size 1×, metres: a business card (3.5 × 2 in) about the size of a door. */
export const CARD_WIDTH = 1.75;

/** How far the card keeps from the floor (its label hangs under it) and from the top of the wall, metres. */
const CARD_FLOOR_MARGIN = 0.35;
const CARD_TOP_MARGIN = 0.08;

/**
 * Where the card hangs when nobody has moved it: in the middle of the widest
 * gap between doors (with doors evenly spaced, between the first two), so it
 * never covers one. With one door it faces it from across the room.
 */
export function autoCardAngle(doorAngles: number[]): number {
  if (doorAngles.length === 0) return 0;
  if (doorAngles.length === 1) return normalizeAngle(doorAngles[0] + Math.PI);
  const sorted = doorAngles.map(normalizeAngle).sort((a, b) => a - b);
  let best = { gap: -1, middle: 0 };
  sorted.forEach((angle, index) => {
    const next = index + 1 < sorted.length ? sorted[index + 1] : sorted[0] + TAU;
    const gap = next - angle;
    if (gap > best.gap + 1e-9) best = { gap, middle: normalizeAngle(angle + gap / 2) };
  });
  return best.middle;
}

/** The card's angle in radians: the editor's, or the automatic one. */
export function cardAngle(placement: CallingCardPlacement, doorAngles: number[]): number {
  return placement.angle === null ? autoCardAngle(doorAngles) : normalizeAngle(toRadians(placement.angle));
}

/** The card's size in metres for a picture of `aspect` (width ÷ height) at `scale`. */
export function cardSize(aspect: number, scale: number): { width: number; height: number } {
  const width = CARD_WIDTH * scale;
  const safeAspect = Number.isFinite(aspect) && aspect > 0.2 ? aspect : 1.75;
  return { width, height: width / safeAspect };
}

/** The card's middle height, kept so the whole card (and its label) stays between the floor and the top of the wall. */
export function clampCardHeight(height: number, cardHeight: number, wallHeight: number): number {
  const low = cardHeight / 2 + CARD_FLOOR_MARGIN;
  const high = wallHeight - cardHeight / 2 - CARD_TOP_MARGIN;
  return high < low ? wallHeight / 2 : Math.min(Math.max(height, low), high);
}

/**
 * Where the card hangs: its middle, and its turn to face the centre. A flat
 * card on a round wall touches it in the middle and would poke into it at
 * the edges, so its middle stands off the wall by just enough that the edges
 * stay 4 cm proud of it. (The doors' convention: angle 0 is straight ahead,
 * the wall there is at z = −radius.)
 */
export function cardPlacement(angle: number, height: number, width: number, wallRadius: number) {
  const half = width / 2;
  const distance = Math.sqrt(Math.max(wallRadius * wallRadius - half * half, 0)) - 0.04;
  return { x: distance * Math.sin(angle), y: height, z: -distance * Math.cos(angle), rotationY: -angle, distance };
}

/**
 * The doors the card covers part of, by index: their angles are closer to the
 * card's than half the card's width plus half a door's (frame included), as
 * seen from the middle of the room. The editor warns about these.
 */
export function doorsUnderCard(angle: number, cardWidth: number, doorAngles: number[], wallRadius: number, doorWidth = 1.3): number[] {
  const half = (width: number) => Math.atan(width / 2 / (wallRadius - 0.1));
  const reach = half(cardWidth) + half(doorWidth + 0.24);
  return doorAngles.flatMap((doorAngle, index) => {
    const apart = Math.abs(normalizeAngle(doorAngle - angle + Math.PI) - Math.PI);
    return apart < reach ? [index] : [];
  });
}

/** The angle of a point on the floor plan (the editor drags the card to where the pointer meets the wall). */
export function angleOfPoint(x: number, z: number): number {
  return normalizeAngle(Math.atan2(x, -z));
}
