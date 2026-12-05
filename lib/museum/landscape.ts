/**
 * lib/museum/landscape.ts — the Museum Room's landscape mode on phones.
 *
 * The owner, 12/05/26: a button that turns the room to landscape on a phone.
 * Two ways, tried in this order (components/museum/MuseumStage.tsx):
 *
 *   1. "locked": the room goes full screen and the Screen Orientation API
 *      locks it to landscape. A real rotation: the phone's own keyboard and
 *      status bar turn too. Android's browsers can; iPhones can't (Safari has
 *      no orientation lock, and no full screen for anything but video).
 *   2. "css": the room's frame covers the screen and, while the phone is held
 *      upright, is turned 90° with CSS, the way kalamari.arts' museum does it
 *      (gallery/museum/MuseumClient.tsx). Measured in pixels, centred, then
 *      turned about its own middle, so the turned box lands exactly on the
 *      screen.
 *
 * In "css" mode a tap still lands on the right button (the browser hit-tests
 * through the turn), but a finger's movement is still measured in the
 * screen's own axes. toContentSpace() turns it into the room's axes for the
 * joystick and drag-to-look (TouchControls).
 *
 * Pure helpers; the parts that need a browser take it as arguments.
 */

export type LandscapeMode = "off" | "locked" | "css";

export type Viewport = { w: number; h: number };

/**
 * A movement measured on screen (dx right, dy down), in the room's own axes.
 * The room is turned 90° clockwise, so its "right" is the screen's "down" and
 * its "up" is the screen's "right".
 */
export function toContentSpace(dx: number, dy: number, rotated: boolean): { x: number; y: number } {
  return rotated ? { x: dy, y: -dx } : { x: dx, y: dy };
}

/** The frame's inline style in "css" mode: the whole screen, turned while the phone is upright. */
export function forcedLandscapeStyle(viewport: Viewport, portrait: boolean): React.CSSProperties {
  const base: React.CSSProperties = { position: "fixed", zIndex: 70, borderRadius: 0, aspectRatio: "auto" };
  if (!portrait) return { ...base, top: 0, left: 0, width: viewport.w, height: viewport.h };
  // Laid out as height × width, centred, then turned about its own middle:
  // its footprint is then exactly width × height, the screen.
  return { ...base, top: "50%", left: "50%", width: viewport.h, height: viewport.w, transform: "translate(-50%, -50%) rotate(90deg)", transformOrigin: "center center" };
}

/** The bits of the browser the real lock needs (typed loosely: lock() isn't in every DOM typing). */
type OrientationLike = { lock?: (orientation: string) => Promise<void>; unlock?: () => void };

/**
 * Full screen, then a landscape lock. True when both worked. When the lock
 * fails after full screen began, full screen is left again (the CSS turn
 * can't run inside it: browsers force `transform: none` on a full-screen
 * element). Must be called from a tap or click.
 */
export async function lockLandscape(
  element: HTMLElement | null,
  doc: Document = document,
  orientation: OrientationLike | undefined = typeof screen === "undefined" ? undefined : (screen.orientation as OrientationLike | undefined)
): Promise<boolean> {
  if (!element?.requestFullscreen || !orientation?.lock) return false;
  const wasFullscreen = Boolean(doc.fullscreenElement);
  try {
    if (!wasFullscreen) await element.requestFullscreen();
    await orientation.lock("landscape");
    return true;
  } catch {
    if (!wasFullscreen && doc.fullscreenElement) await doc.exitFullscreen().catch(() => {});
    return false;
  }
}

/** Lets the screen turn freely again (full screen stays as it is). */
export function unlockLandscape(orientation: OrientationLike | undefined = typeof screen === "undefined" ? undefined : (screen.orientation as OrientationLike | undefined)): void {
  try {
    orientation?.unlock?.();
  } catch {
    // Not locked, or not supported: nothing to undo.
  }
}
