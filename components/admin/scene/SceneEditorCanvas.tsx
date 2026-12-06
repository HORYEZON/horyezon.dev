/**
 * components/admin/scene/SceneEditorCanvas.tsx — the Scene editor's room
 * (Admin → Museum Room, v1.5): the real Museum Room, with the unsaved door
 * looks and Calling Card, to click and drag.
 *
 * The room, the doors and the card are the public room's own components
 * (Room, Door3D, CallingCard3D), so what's edited here is what visitors walk
 * into. Drag to look around (OrbitControls round a point at eye height in the
 * middle), scroll or pinch to step back. Picking a door or the card from the
 * list under the room walks the view up to it (the orbit's centre moves
 * close to it; "Whole room" goes back). Click a door or the card to select
 * it; drag the selected card and it slides round the wall and up and down,
 * following the pointer to where its ray meets the round wall (worked out
 * here rather than by picking an invisible mesh, so nothing in front of the
 * wall can catch the drag).
 *
 * Loaded only on this tab (next/dynamic, no SSR): three.js never weighs on
 * the rest of the admin.
 */
"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Raycaster, Vector2 } from "three";
import { CallingCard3D } from "@/components/museum/CallingCard3D";
import { Door3D } from "@/components/museum/Door3D";
import { Room } from "@/components/museum/Room";
import type { LogoStyle } from "@/lib/brand";
import type { Door } from "@/lib/museum/doors";
import { MUSEUM_SIZE, ROOM, doorPlacement } from "@/lib/museum/layout";
import { angleOfPoint, cardAngle } from "@/lib/museum/scene";
import type { CallingCardPlacement, LightMode } from "@/lib/museum/settings";

export type Selection = { kind: "door"; slug: string } | { kind: "card" } | null;

const TARGET: [number, number, number] = [0, ROOM.eyeHeight, 0];
/** The whole-room view: a little behind the middle, a little above eye height. */
const OVERVIEW: [number, number, number] = [0, ROOM.eyeHeight + 0.4, 3.2];
/** Facing something: the orbit's centre this far out toward it (of the wall's radius)… */
const FOCUS_REACH = 0.55;
/** …and the camera this much nearer the middle than that. */
const FOCUS_BACK = 2.6;

/** Where the pointer's ray meets the round wall, from inside the room (null if it doesn't). */
function wallHit(ray: Raycaster["ray"], radius: number): { x: number; y: number; z: number } | null {
  const { origin: o, direction: d } = ray;
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-9) return null;
  const b = 2 * (o.x * d.x + o.z * d.z);
  const c = o.x * o.x + o.z * o.z - radius * radius;
  const t = (-b + Math.sqrt(Math.max(b * b - 4 * a * c, 0))) / (2 * a);
  return t > 0 ? { x: o.x + t * d.x, y: o.y + t * d.y, z: o.z + t * d.z } : null;
}

/** While the card is being dragged: follows the pointer round the wall, and lets go on release. */
function CardDragger({ active, radius, onMove, onEnd }: { active: boolean; radius: number; onMove: (degrees: number, height: number) => void; onEnd: () => void }) {
  const { camera, gl } = useThree();
  const raycaster = useMemo(() => new Raycaster(), []);
  useEffect(() => {
    if (!active) return;
    const pointer = new Vector2();
    const move = (event: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = wallHit(raycaster.ray, radius);
      if (hit) onMove((angleOfPoint(hit.x, hit.z) * 180) / Math.PI, hit.y);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", onEnd);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", onEnd);
    };
  }, [active, camera, gl, raycaster, radius, onMove, onEnd]);
  return null;
}

export default function SceneEditorCanvas({
  doors,
  logo,
  card,
  placement,
  selection,
  onSelect,
  dragging,
  onDragStart,
  onDrag,
  onDragEnd,
  side,
  light,
  focus,
}: {
  doors: Door[];
  logo: LogoStyle;
  card: { front: string; back: string | null } | null;
  placement: CallingCardPlacement;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  dragging: boolean;
  onDragStart: () => void;
  onDrag: (degrees: number, height: number) => void;
  onDragEnd: () => void;
  /** Which face of the card to show. */
  side: "front" | "back";
  light: LightMode;
  /** Walk the view up to this angle (radians) at this height; without them, back to the whole room. A new object each time, so the same pick twice still moves the view. */
  focus: { angle?: number; height?: number; at: number } | null;
}) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const [near, setNear] = useState(false);
  const size = MUSEUM_SIZE;
  const placements = useMemo(() => doors.map((_, index) => doorPlacement(index, doors.length, size.radius - 0.1)), [doors, size.radius]);
  const angle = cardAngle(placement, placements.map((p) => p.angle));

  // Picking something from the list walks the view up to it, level with it,
  // so it fills the middle of the frame; null goes back to the whole room.
  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    if (!focus || focus.angle === undefined || focus.height === undefined) {
      orbit.target.set(...TARGET);
      orbit.object.position.set(...OVERVIEW);
      setNear(false);
    } else {
      const out = { x: Math.sin(focus.angle), z: -Math.cos(focus.angle) };
      const reach = size.radius * FOCUS_REACH;
      orbit.target.set(out.x * reach, focus.height, out.z * reach);
      orbit.object.position.set(out.x * (reach - FOCUS_BACK), focus.height + 0.05, out.z * (reach - FOCUS_BACK));
      setNear(true);
    }
    orbit.update();
  }, [focus, size.radius]);

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ fov: 70, near: 0.05, far: 60, position: OVERVIEW }}
      onPointerMissed={() => onSelect(null)}
      aria-label="The Museum Room, to edit: click a door or the calling card"
      style={{ cursor: dragging ? "grabbing" : undefined }}
    >
      <Room doorAngles={placements.map((p) => p.angle)} logo={logo} size={size} light={light} />
      {doors.map((door, index) => (
        <group
          key={door.slug}
          onClick={(event) => {
            event.stopPropagation();
            onSelect({ kind: "door", slug: door.slug });
          }}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <Door3D
            door={door}
            position={[placements[index].x, 0, placements[index].z]}
            rotationY={placements[index].rotationY}
            state="closed"
            targeted={selection?.kind === "door" && selection.slug === door.slug}
            lightWalls={light === "light"}
          />
        </group>
      ))}
      {card && placement.enabled ? (
        <group
          onPointerDown={(event) => {
            event.stopPropagation();
            if (selection?.kind === "card") onDragStart();
            else onSelect({ kind: "card" });
          }}
          onPointerOver={() => (document.body.style.cursor = selection?.kind === "card" ? "grab" : "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <CallingCard3D
            front={card.front}
            back={card.back}
            angle={angle}
            height={placement.height}
            scale={placement.scale}
            wallRadius={size.radius}
            wallHeight={size.height}
            lightWalls={light === "light"}
            selected={selection?.kind === "card"}
            side={side}
          />
        </group>
      ) : null}
      <CardDragger active={dragging} radius={size.radius} onMove={onDrag} onEnd={onDragEnd} />
      {/* Up close the orbit's centre is near the wall, so the camera may not swing as far (it would leave the room). */}
      <OrbitControls ref={controls} target={TARGET} enabled={!dragging} enablePan={false} minDistance={0.6} maxDistance={near ? 3.4 : 6.4} maxPolarAngle={Math.PI * 0.62} minPolarAngle={Math.PI * 0.18} rotateSpeed={0.6} />
    </Canvas>
  );
}
