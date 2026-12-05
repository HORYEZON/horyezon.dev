/**
 * components/museum/PlayerRig.tsx — the visitor: where they stand and look.
 *
 * Lives inside the <Canvas> and runs once per frame:
 *   1. turn: mouse (pointer lock), touch drag, the right joystick or the
 *      gyroscope (all through lookRef), ←/→ keys, or a gamepad's right stick;
 *   2. move: W A S D / ↑ ↓, the touch joystick (moveRef) or a gamepad's left
 *      stick; Shift runs;
 *   3. jump: Space, the phone's jump button or a gamepad's top face button
 *      (jumpRef), a simple arc;
 *   4. aim: which door is in front of you and in reach → onTarget();
 *   5. or, while entering a door, walk the visitor through it (autopilot).
 *
 * The math is in lib/museum/layout.ts (tested). Same conventions and speeds
 * as kalamari's museum PlayerControls, trimmed to one round room. The jump
 * (v1.3) is kalamari's too: JUMP_VELOCITY 4.2, JUMP_GRAVITY 11, a quick
 * 0.8 m hop. So is the gamepad (lib/museum/gamepad.ts).
 */
"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type { PerspectiveCamera } from "three";
import { readMuseumGamepad } from "@/lib/museum/gamepad";
import { ROOM, facingDoor, step, type Vec2 } from "@/lib/museum/layout";

/** kalamari's roomConstants.ts: up-speed (m/s) and gravity (m/s²) of the jump. */
const JUMP_VELOCITY = 4.2;
const JUMP_GRAVITY = 11;
/** A gamepad's right stick at full tilt turns this fast (rad/s). */
const PAD_LOOK_SPEED = 2.4;

type PlayerRigProps = {
  /** Floor positions of the doors, for aiming. */
  doors: Vec2[];
  /** Keys held down, by KeyboardEvent.code (written by MuseumScene). */
  keys: React.RefObject<Set<string>>;
  /** Touch joystick: x = strafe, y = forward, each −1…1. */
  moveRef: React.RefObject<{ x: number; y: number }>;
  /** Touch look: pixels dragged since the last frame (read, then zeroed). */
  lookRef: React.RefObject<{ x: number; y: number }>;
  /** A jump was asked for (Space, the button, a gamepad): read, then reset. */
  jumpRef?: React.RefObject<boolean>;
  /** Starting direction (radians). */
  initialYaw: number;
  /** Walk to this floor point (entering a door); null = normal control. */
  autopilot: Vec2 | null;
  onTarget: (index: number | null) => void;
  /** How far from the centre the visitor may walk (the foyer is smaller). */
  walkRadius?: number;
  /** Where the visitor starts (the centre unless given; with Multiplayer on, a spot near it, so two visitors don't stand inside each other). */
  initialPosition?: Vec2;
  /** Read a gamepad every frame (Admin → Museum Room → tools). */
  gamepad?: boolean;
  /** A gamepad's primary button: open the door being aimed at. */
  onPadActivate?: () => void;
};

export function PlayerRig({
  doors,
  keys,
  moveRef,
  lookRef,
  jumpRef,
  initialYaw,
  autopilot,
  onTarget,
  walkRadius = ROOM.walkRadius,
  initialPosition,
  gamepad = false,
  onPadActivate,
}: PlayerRigProps) {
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
  const jumpOffset = useRef(0);
  const jumpVelocity = useRef(0);
  const activateRef = useRef(onPadActivate);
  activateRef.current = onPadActivate;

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
    const pad = gamepad && !autopilot ? readMuseumGamepad() : null;

    // 1. Turn
    const look = lookRef.current;
    if (look.x || look.y) {
      yaw.current -= look.x * ROOM.touchLookSensitivity;
      pitch.current = Math.max(-1.2, Math.min(1.2, pitch.current - look.y * ROOM.touchLookSensitivity));
      lookRef.current = { x: 0, y: 0 };
    }
    const turn = (held.has("ArrowLeft") ? 1 : 0) - (held.has("ArrowRight") ? 1 : 0);
    yaw.current += turn * ROOM.keyTurnSpeed * delta;
    if (pad?.connected) {
      yaw.current -= pad.lookX * PAD_LOOK_SPEED * delta;
      pitch.current = Math.max(-1.2, Math.min(1.2, pitch.current + pad.lookY * PAD_LOOK_SPEED * delta));
      if (pad.turnLeft) yaw.current += Math.PI / 8;
      if (pad.turnRight) yaw.current -= Math.PI / 8;
    }

    // 3. Jump: a simple arc, one at a time.
    if ((jumpRef?.current || pad?.jump) && jumpOffset.current <= 0 && !autopilot) jumpVelocity.current = JUMP_VELOCITY;
    if (jumpRef) jumpRef.current = false;
    if (jumpVelocity.current !== 0 || jumpOffset.current > 0) {
      jumpOffset.current += jumpVelocity.current * delta;
      jumpVelocity.current -= JUMP_GRAVITY * delta;
      if (jumpOffset.current <= 0) {
        jumpOffset.current = 0;
        jumpVelocity.current = 0;
      }
    }

    if (autopilot) {
      // 5. Entering: glide to the doorway and settle the view.
      position.current = {
        x: position.current.x + (autopilot.x - position.current.x) * Math.min(1, delta * 2.2),
        z: position.current.z + (autopilot.z - position.current.z) * Math.min(1, delta * 2.2),
      };
      pitch.current += (0 - pitch.current) * Math.min(1, delta * 3);
    } else {
      // 2. Move
      const forwardInput =
        (held.has("KeyW") || held.has("ArrowUp") ? 1 : 0) - (held.has("KeyS") || held.has("ArrowDown") ? 1 : 0) + moveRef.current.y + (pad?.moveY ?? 0);
      const strafeInput = (held.has("KeyD") ? 1 : 0) - (held.has("KeyA") ? 1 : 0) + moveRef.current.x + (pad?.moveX ?? 0);
      if (forwardInput || strafeInput) {
        const speed = ROOM.moveSpeed * (held.has("ShiftLeft") || held.has("ShiftRight") ? 1.6 : 1);
        position.current = step(position.current, yaw.current, { forward: forwardInput, strafe: strafeInput }, speed, delta, walkRadius);
      }
      // 4. Aim
      const target = facingDoor(position.current, yaw.current, doors);
      if (target !== lastTarget.current) {
        lastTarget.current = target;
        onTarget(target);
      }
      if (pad?.activate) activateRef.current?.();
    }

    camera.position.set(position.current.x, ROOM.eyeHeight + jumpOffset.current, position.current.z);
    camera.rotation.set(pitch.current, yaw.current, 0, "YXZ");
  });

  return null;
}
