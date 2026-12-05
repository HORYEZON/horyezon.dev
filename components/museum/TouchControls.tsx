/**
 * components/museum/TouchControls.tsx — the phone controls, over the canvas.
 *
 * Ported in spirit from kalamari's museum TouchControls (same joystick size,
 * same look sensitivity), trimmed down: an HTML layer beside the <Canvas>
 * that only writes two refs PlayerRig reads each frame, so a finger moving
 * never re-renders the 3D scene.
 *   - bottom-left joystick → moveRef (x = strafe, y = forward, −1…1);
 *   - drag anywhere else → lookRef (pixels, accumulated per frame).
 * Touches are tracked by identifier, so one thumb can walk while the other looks.
 *
 * In landscape mode's CSS turn (lib/museum/landscape.ts) the whole room is
 * turned 90°: `rotated` turns each finger movement into the room's own axes,
 * so pushing the stick "up" as the visitor sees it still walks forward.
 */
"use client";

import { useRef, useState } from "react";
import { toContentSpace } from "@/lib/museum/landscape";

const JOYSTICK_RADIUS = 46; // px, as kalamari

type TouchControlsProps = {
  moveRef: React.RefObject<{ x: number; y: number }>;
  lookRef: React.RefObject<{ x: number; y: number }>;
  /** The room is turned 90° with CSS (landscape mode on an upright phone). */
  rotated?: boolean;
};

export function TouchControls({ moveRef, lookRef, rotated = false }: TouchControlsProps) {
  const base = useRef<HTMLDivElement>(null);
  const stickId = useRef<number | null>(null);
  const lookIds = useRef(new Map<number, { x: number; y: number }>());
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  function stickFrom(touch: React.Touch) {
    // The centre is right as measured (turning a box keeps its middle); the offset needs the room's axes.
    const rect = base.current!.getBoundingClientRect();
    const { x: dx, y: dy } = toContentSpace(touch.clientX - (rect.left + rect.width / 2), touch.clientY - (rect.top + rect.height / 2), rotated);
    const distance = Math.min(Math.hypot(dx, dy), JOYSTICK_RADIUS);
    const angle = Math.atan2(dy, dx);
    const px = { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
    setKnob(px);
    // Screen y grows downward; pushing up means walking forward.
    moveRef.current = { x: px.x / JOYSTICK_RADIUS, y: -px.y / JOYSTICK_RADIUS };
  }

  function onTouchStart(event: React.TouchEvent) {
    for (const touch of Array.from(event.changedTouches)) {
      const rect = base.current!.getBoundingClientRect();
      const onStick =
        stickId.current === null && Math.hypot(touch.clientX - (rect.left + rect.width / 2), touch.clientY - (rect.top + rect.height / 2)) < JOYSTICK_RADIUS * 1.6;
      if (onStick) {
        stickId.current = touch.identifier;
        stickFrom(touch);
      } else {
        lookIds.current.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
      }
    }
  }

  function onTouchMove(event: React.TouchEvent) {
    for (const touch of Array.from(event.changedTouches)) {
      if (touch.identifier === stickId.current) {
        stickFrom(touch);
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
      if (touch.identifier === stickId.current) {
        stickId.current = null;
        setKnob({ x: 0, y: 0 });
        moveRef.current = { x: 0, y: 0 };
      }
      lookIds.current.delete(touch.identifier);
    }
  }

  return (
    <div
      className="absolute inset-0 touch-none select-none"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      aria-hidden="true"
    >
      <div
        ref={base}
        className="absolute bottom-6 left-6 rounded-full border border-white/25 bg-white/5 backdrop-blur-sm"
        style={{ width: JOYSTICK_RADIUS * 2 + 24, height: JOYSTICK_RADIUS * 2 + 24 }}
      >
        <div
          className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-white/20"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
      </div>
    </div>
  );
}
