/**
 * components/museum/PlayerRig.tsx — the visitor: where they stand and look.
 *
 * Lives inside the <Canvas> and runs once per frame:
 *   1. turn: mouse (pointer lock), touch drag (lookRef) or ←/→ keys;
 *   2. move: W A S D / ↑ ↓ or the touch joystick (moveRef), Shift runs;
 *   3. aim: which door is in front of you and in reach → onTarget();
 *   4. or, while entering a door, walk the visitor through it (autopilot).
 *
 * The math is in lib/museum/layout.ts (tested). Same conventions and speeds
 * as kalamari's museum PlayerControls, trimmed to one round room.
 */
"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { PerspectiveCamera } from "three";
import { ROOM, facingDoor, step, type Vec2 } from "@/lib/museum/layout";

type PlayerRigProps = {
  /** Floor positions of the doors, for aiming. */
  doors: Vec2[];
  /** Keys held down, by KeyboardEvent.code (written by MuseumScene). */
  keys: React.RefObject<Set<string>>;
  /** Touch joystick: x = strafe, y = forward, each −1…1. */
  moveRef: React.RefObject<{ x: number; y: number }>;
  /** Touch look: pixels dragged since the last frame (read, then zeroed). */
  lookRef: React.RefObject<{ x: number; y: number }>;
  /** Starting direction (radians). */
  initialYaw: number;
  /** Walk to this floor point (entering a door); null = normal control. */
  autopilot: Vec2 | null;
  onTarget: (index: number | null) => void;
  /** How far from the centre the visitor may walk (the foyer is smaller). */
  walkRadius?: number;
  /** Where the visitor starts (the centre unless given; with Multiplayer on, a spot near it, so two visitors don't stand inside each other). */
  initialPosition?: Vec2;
};

export function PlayerRig({ doors, keys, moveRef, lookRef, initialYaw, autopilot, onTarget, walkRadius = ROOM.walkRadius, initialPosition }: PlayerRigProps) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const size = useThree((state) => state.size);

  // A tall (portrait) screen sees little to the sides at a normal field of
  // view; widen it there so a phone still sees the doors either side.
  useEffect(() => {
    if (!("fov" in camera)) return;
    (camera as PerspectiveCamera).fov = size.width < size.height ? 88 : 72;
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  const yaw = useRef(initialYaw);
  const pitch = useRef(0);
  const position = useRef<Vec2>(initialPosition ?? { x: 0, z: 0 });
  const lastTarget = useRef<number | null>(null);

  // Mouse look, only while the pointer is locked to the canvas.
  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return;
      yaw.current -= event.movementX * ROOM.mouseLookSensitivity;
      pitch.current = Math.max(-1.2, Math.min(1.2, pitch.current - event.movementY * ROOM.mouseLookSensitivity));
    };
    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, [canvas]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1); // a hitch shouldn't teleport anyone
    const held = keys.current;

    // 1. Turn
    const look = lookRef.current;
    if (look.x || look.y) {
      yaw.current -= look.x * ROOM.touchLookSensitivity;
      pitch.current = Math.max(-1.2, Math.min(1.2, pitch.current - look.y * ROOM.touchLookSensitivity));
      lookRef.current = { x: 0, y: 0 };
    }
    const turn = (held.has("ArrowLeft") ? 1 : 0) - (held.has("ArrowRight") ? 1 : 0);
    yaw.current += turn * ROOM.keyTurnSpeed * delta;

    if (autopilot) {
      // 4. Entering: glide to the doorway and settle the view.
      position.current = {
        x: position.current.x + (autopilot.x - position.current.x) * Math.min(1, delta * 2.2),
        z: position.current.z + (autopilot.z - position.current.z) * Math.min(1, delta * 2.2),
      };
      pitch.current += (0 - pitch.current) * Math.min(1, delta * 3);
    } else {
      // 2. Move
      const forwardInput =
        (held.has("KeyW") || held.has("ArrowUp") ? 1 : 0) - (held.has("KeyS") || held.has("ArrowDown") ? 1 : 0) + moveRef.current.y;
      const strafeInput = (held.has("KeyD") ? 1 : 0) - (held.has("KeyA") ? 1 : 0) + moveRef.current.x;
      if (forwardInput || strafeInput) {
        const speed = ROOM.moveSpeed * (held.has("ShiftLeft") || held.has("ShiftRight") ? 1.6 : 1);
        position.current = step(position.current, yaw.current, { forward: forwardInput, strafe: strafeInput }, speed, delta, walkRadius);
      }
      // 3. Aim
      const target = facingDoor(position.current, yaw.current, doors);
      if (target !== lastTarget.current) {
        lastTarget.current = target;
        onTarget(target);
      }
    }

    camera.position.set(position.current.x, ROOM.eyeHeight, position.current.z);
    camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
  });

  return null;
}
