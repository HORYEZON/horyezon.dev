/**
 * lib/museum/landscape.test.ts — landscape mode's math and its two ways in
 * (lib/museum/landscape.ts). The real lock is checked with stand-ins for the
 * browser's full screen and orientation APIs.
 */
import { describe, expect, it, vi } from "vitest";
import { forcedLandscapeStyle, lockLandscape, toContentSpace, unlockLandscape } from "./landscape";

describe("toContentSpace", () => {
  it("leaves a movement alone when the room isn't turned", () => {
    expect(toContentSpace(5, -3, false)).toEqual({ x: 5, y: -3 });
  });

  it("turns it into the room's axes when the room is turned 90° clockwise", () => {
    // A finger moving right on the screen moves up in the turned room…
    expect(toContentSpace(10, 0, true)).toEqual({ x: 0, y: -10 });
    // …and moving down on the screen moves right in the room.
    expect(toContentSpace(0, 10, true)).toEqual({ x: 10, y: -0 });
  });
});

describe("forcedLandscapeStyle", () => {
  const phone = { w: 390, h: 844 };

  it("lays the frame out sideways and turns it about its middle on an upright phone", () => {
    const style = forcedLandscapeStyle(phone, true);
    expect(style).toMatchObject({ position: "fixed", top: "50%", left: "50%", width: 844, height: 390 });
    expect(style.transform).toBe("translate(-50%, -50%) rotate(90deg)");
  });

  it("just covers the screen when the phone is already sideways", () => {
    const style = forcedLandscapeStyle({ w: 844, h: 390 }, false);
    expect(style).toMatchObject({ position: "fixed", top: 0, left: 0, width: 844, height: 390 });
    expect(style.transform).toBeUndefined();
  });
});

describe("lockLandscape", () => {
  function fakes(lockWorks: boolean) {
    const doc = { fullscreenElement: null as unknown, exitFullscreen: vi.fn(async () => void (doc.fullscreenElement = null)) };
    const element = { requestFullscreen: vi.fn(async () => void (doc.fullscreenElement = element)) };
    const orientation = { lock: vi.fn(async () => (lockWorks ? undefined : Promise.reject(new Error("NotSupported")))), unlock: vi.fn() };
    return { doc, element, orientation };
  }

  it("goes full screen and locks to landscape where the browser allows it", async () => {
    const { doc, element, orientation } = fakes(true);
    expect(await lockLandscape(element as unknown as HTMLElement, doc as unknown as Document, orientation)).toBe(true);
    expect(orientation.lock).toHaveBeenCalledWith("landscape");
    expect(doc.fullscreenElement).toBe(element);
  });

  it("leaves the full screen it started when the lock is refused, for the CSS turn", async () => {
    const { doc, element, orientation } = fakes(false);
    expect(await lockLandscape(element as unknown as HTMLElement, doc as unknown as Document, orientation)).toBe(false);
    expect(doc.exitFullscreen).toHaveBeenCalled();
    expect(doc.fullscreenElement).toBeNull();
  });

  it("doesn't try at all without the APIs (an iPhone)", async () => {
    const { doc } = fakes(true);
    expect(await lockLandscape({} as HTMLElement, doc as unknown as Document, undefined)).toBe(false);
  });

  it("unlocks quietly, even where unlocking isn't supported", () => {
    const unlock = vi.fn(() => {
      throw new Error("NotSupported");
    });
    expect(() => unlockLandscape({ unlock })).not.toThrow();
  });
});
