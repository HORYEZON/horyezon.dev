/**
 * components/museum/TouchControls.tsx — the phone controls, over the canvas.
 *
 * Ported in spirit from kalamari's museum TouchControls (same joystick size,
 * same look sensitivity): an HTML layer beside the <Canvas> that only writes
 * refs PlayerRig reads each frame, so a finger moving never re-renders the
 * 3D scene.
 *   - bottom-left joystick → moveRef (x = strafe, y = forward, −1…1);
 *   - drag anywhere else → lookRef (pixels, accumulated per frame);
 *   - in landscape mode (v1.3, kalamari's): a right-hand look joystick too,
 *     pushing into lookRef every frame it's held (a rate, not a drag);
 *   - the jump button (v1.3) → jumpRef;
 *   - the gyroscope (v1.3, kalamari's tilt maths): turning the phone turns
 *     the view, into the same lookRef, so it adds to dragging.
 * Touches are tracked by identifier, so one thumb can walk while the other looks.
 *
 * In landscape mode's CSS turn (lib/museum/landscape.ts) the whole room is
 * turned 90°: `rotated` turns each finger movement into the room's own axes,
 * so pushing the stick "up" as the visitor sees it still walks forward.
 */
"use client";

import { ArrowUpFromLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toContentSpace } from "@/lib/museum/landscape";

const JOYSTICK_RADIUS = 46; // px, as kalamari
/** Full deflection of the right stick for one second = this many screen-widths of drag (kalamari's). */
const LOOK_JOYSTICK_SCREENS_PER_SEC = 1;
/** Pixels of equivalent drag per degree the phone turns (kalamari's). */
const GYRO_LOOK_SENSITIVITY = 2.2;

type TouchControlsProps = {
  moveRef: React.RefObject<{ x: number; y: number }>;
  lookRef: React.RefObject<{ x: number; y: number }>;
  /** Set true by the jump button; PlayerRig reads and resets it. Left out: no jump button. */
  jumpRef?: React.RefObject<boolean>;
  /** The room is turned 90° with CSS (landscape mode on an upright phone). */
  rotated?: boolean;
  /** Landscape mode (either way): adds the right look joystick. */
  landscape?: boolean;
  /** Tilt to look. The switch asks for permission first (iOS needs a tap). */
  gyro?: boolean;
  /** Something to tell the visitor (no motion sensor, …). */
  onNotice?: (text: string) => void;
};

function useStick() {
  const base = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  return { base, id, knob, setKnob };
}

export function TouchControls({ moveRef, lookRef, jumpRef, rotated = false, landscape = false, gyro = false, onNotice }: TouchControlsProps) {
  const move = useStick();
  const lookStick = useStick();
  const lookVector = useRef({ x: 0, y: 0 });
  const lookIds = useRef(new Map<number, { x: number; y: number }>());
  const noticeRef = useRef(onNotice);
  noticeRef.current = onNotice;

  /** A touch's offset from a stick's centre, in the room's axes, clamped to the stick. */
  function stickOffset(stick: ReturnType<typeof useStick>, touch: React.Touch) {
    // The centre is right as measured (turning a box keeps its middle); the offset needs the room's axes.
    const rect = stick.base.current!.getBoundingClientRect();
    const { x: dx, y: dy } = toContentSpace(touch.clientX - (rect.left + rect.width / 2), touch.clientY - (rect.top + rect.height / 2), rotated);
    const distance = Math.min(Math.hypot(dx, dy), JOYSTICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const px = { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
    stick.setKnob(px);
    return px;
  }

  function moveFrom(touch: React.Touch) {
    const px = stickOffset(move, touch);
    // Screen y grows downward; pushing up means walking forward.
    moveRef.current = { x: px.x / JOYSTICK_RADIUS, y: -px.y / JOYSTICK_RADIUS };
  }

  function lookFrom(touch: React.Touch) {
    const px = stickOffset(lookStick, touch);
    lookVector.current = { x: px.x / JOYSTICK_RADIUS, y: px.y / JOYSTICK_RADIUS };
  }

  function near(stick: ReturnType<typeof useStick>, touch: React.Touch) {
    const rect = stick.base.current?.getBoundingClientRect();
    if (!rect) return false;
    return Math.hypot(touch.clientX - (rect.left + rect.width / 2), touch.clientY - (rect.top + rect.height / 2)) < JOYSTICK_RADIUS * 1.6;
  }

  function onTouchStart(event: React.TouchEvent) {
    for (const touch of Array.from(event.changedTouches)) {
      if (move.id.current === null && near(move, touch)) {
        move.id.current = touch.identifier;
        moveFrom(touch);
      } else if (landscape && lookStick.id.current === null && near(lookStick, touch)) {
        lookStick.id.current = touch.identifier;
        lookFrom(touch);
      } else {
        lookIds.current.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
      }
    }
  }

  function onTouchMove(event: React.TouchEvent) {
    for (const touch of Array.from(event.changedTouches)) {
      if (touch.identifier === move.id.current) {
        moveFrom(touch);
        continue;
      }
      if (touch.identifier === lookStick.id.current) {
        lookFrom(touch);
        continue;
      }
      const last = lookIds.current.get(touch.identifier);
      if (!last) continue;
      const drag = toContentSpace(touch.clientX - last.x, touch.clientY - last.y, rotated);
      lookRef.current = { x: lookRef.current.x + drag.x, y: lookRef.current.y + drag.y };
      lookIds.current.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
    }
  }

  function onTouchEnd(event: React.TouchEvent) {
    for (const touch of Array.from(event.changedTouches)) {
      if (touch.identifier === move.id.current) {
        move.id.current = null;
        move.setKnob({ x: 0, y: 0 });
        moveRef.current = { x: 0, y: 0 };
      }
      if (touch.identifier === lookStick.id.current) {
        lookStick.id.current = null;
        lookStick.setKnob({ x: 0, y: 0 });
        lookVector.current = { x: 0, y: 0 };
      }
      lookIds.current.delete(touch.identifier);
    }
  }

  // The right stick is a rate: while it's held, it keeps adding to lookRef,
  // in the same "pixels of drag" unit a finger writes (kalamari's loop).
  useEffect(() => {
    if (!landscape) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // A dropped frame or a tab coming back mustn't snap the view round.
      const dt = Math.min(now - last, 50);
      last = now;
      // One "screen" across the view: under the CSS turn that's the window's height.
      const span = rotated ? window.innerHeight : window.innerWidth;
      const v = lookVector.current;
      if (Math.hypot(v.x, v.y) > 0.15) {
        const perMs = (span * LOOK_JOYSTICK_SCREENS_PER_SEC) / 1000;
        lookRef.current = { x: lookRef.current.x + v.x * perMs * dt, y: lookRef.current.y + v.y * perMs * dt };
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [landscape, lookRef, rotated]);

  // Tilt to look: where the back of the phone points, rebuilt from all three
  // angles, so it stays steady held upright or sideways (kalamari's notes in
  // its TouchControls explain the Euler-angle traps this avoids). Turned into
  // a change per reading, smoothed, and added to lookRef.
  useEffect(() => {
    if (!gyro) return;
    if (!("DeviceOrientationEvent" in window)) {
      noticeRef.current?.("This device can't tilt to look.");
      return;
    }
    const DEG = Math.PI / 180;
    let lastYaw: number | null = null;
    let lastPitch: number | null = null;
    let smoothYaw = 0;
    let smoothPitch = 0;
    let gotEvent = false;
    let source: string | null = null;

    function onOrientation(e: DeviceOrientationEvent) {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      // Chrome fires two streams in different frames: the first to arrive wins.
      if (source === null) source = e.type;
      else if (e.type !== source) return;
      gotEvent = true;
      const [a, b, g] = [e.alpha * DEG, e.beta * DEG, e.gamma * DEG];
      const [sa, ca, sb, cb, sg, cg] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(g), Math.cos(g)];
      // Rz(a)·Rx(b)·Ry(g) applied to (0, 0, −1): out of the back of the phone.
      const dx = -ca * sg - sa * sb * cg;
      const dy = -sa * sg + ca * sb * cg;
      const dz = -cb * cg;
      const yaw = Math.atan2(dx, dy) / DEG;
      const pitch = Math.asin(Math.max(-1, Math.min(1, dz))) / DEG;
      if (lastYaw !== null && lastPitch !== null) {
        let dYaw = yaw - lastYaw;
        if (dYaw > 180) dYaw -= 360;
        if (dYaw < -180) dYaw += 360;
        const dPitch = Math.max(-15, Math.min(15, pitch - lastPitch));
        dYaw = Math.max(-15, Math.min(15, dYaw));
        smoothYaw = smoothYaw * 0.7 + dYaw * 0.3;
        smoothPitch = smoothPitch * 0.7 + dPitch * 0.3;
        lookRef.current = { x: lookRef.current.x + smoothYaw * GYRO_LOOK_SENSITIVITY, y: lookRef.current.y - smoothPitch * GYRO_LOOK_SENSITIVITY };
      }
      lastYaw = yaw;
      lastPitch = pitch;
    }

    window.addEventListener("deviceorientation", onOrientation);
    // Some Android builds only fill in the non-standard stream.
    const fallback = window.setTimeout(() => {
      if (!gotEvent) window.addEventListener("deviceorientationabsolute", onOrientation as EventListener);
    }, 400);
    const watchdog = window.setTimeout(() => {
      if (!gotEvent) noticeRef.current?.("No motion data came in: tilt to look isn't available here.");
    }, 2500);
    return () => {
      window.removeEventListener("deviceorientation", onOrientation);
      window.removeEventListener("deviceorientationabsolute", onOrientation as EventListener);
      window.clearTimeout(fallback);
      window.clearTimeout(watchdog);
    };
  }, [gyro, lookRef]);

  const stickStyle = (side: "left" | "right"): React.CSSProperties => ({
    width: JOYSTICK_RADIUS * 2 + 24,
    height: JOYSTICK_RADIUS * 2 + 24,
    bottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
    [side]: `calc(1.5rem + env(safe-area-inset-${side}, 0px))`,
  });

  return (
    <>
      <div className="absolute inset-0 touch-none select-none" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd} aria-hidden="true">
        <div ref={move.base} className="absolute rounded-full border border-white/25 bg-white/5 backdrop-blur-sm" style={stickStyle("left")}>
          <div
            className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-white/20"
            style={{ transform: `translate(calc(-50% + ${move.knob.x}px), calc(-50% + ${move.knob.y}px))` }}
          />
        </div>
        {landscape ? (
          <div ref={lookStick.base} className="absolute rounded-full border border-white/25 bg-white/5 backdrop-blur-sm" style={stickStyle("right")}>
            <div
              className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-white/20"
              style={{ transform: `translate(calc(-50% + ${lookStick.knob.x}px), calc(-50% + ${lookStick.knob.y}px))` }}
            />
          </div>
        ) : null}
      </div>
      {/* A sibling of the touch layer, not inside it: a tap here mustn't also turn the view. */}
      {jumpRef ? (
        <button
          type="button"
          aria-label="Jump"
          onTouchStart={(event) => {
            event.preventDefault();
            jumpRef.current = true;
          }}
          onClick={() => (jumpRef.current = true)}
          className="absolute inline-flex size-16 items-center justify-center rounded-full border border-white/25 bg-white/5 text-white/85 backdrop-blur-sm active:scale-95"
          style={{
            touchAction: "none",
            right: "calc(1.5rem + env(safe-area-inset-right, 0px))",
            bottom: landscape ? "calc(10rem + env(safe-area-inset-bottom, 0px))" : "calc(1.75rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <ArrowUpFromLine size={22} />
        </button>
      ) : null}
    </>
  );
}
