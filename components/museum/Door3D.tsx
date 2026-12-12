/**
 * components/museum/Door3D.tsx — one product's door in the rotunda.
 *
 * Drawn in its own frame (the door faces +Z, the hinge on its left), then
 * placed on the wall by its parent. Parts: a frame with light strips in the
 * project's colour, a hinged panel, a glowing doorway behind the panel (seen
 * once it opens), a name plate and a status lamp. A door that isn't live
 * says COMING SOON and only rattles.
 *
 * Since v1.5 (Admin → Museum Room → Scene editor) the panel carries the
 * door's description (its own words, else the project's tagline), the colour
 * can be the door's own, and a locked door says LOCKED, shows a red lamp and
 * only rattles (MuseumScene shows its message).
 *
 * Motion is eased toward a target each frame (`state`), so a door can be
 * re-targeted mid-swing without snapping.
 */
"use client";

import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, MeshBasicMaterial } from "three";
import { PROJECT_STATUS_META } from "@/lib/content/labels";
import type { Door } from "@/lib/museum/doors";
import { ROOM } from "@/lib/museum/layout";

export type DoorState = "closed" | "open" | "rattle";

const FONT_BOLD = "/fonts/SpaceGrotesk-Bold.ttf";
const FONT_MEDIUM = "/fonts/SpaceGrotesk-Medium.ttf";
const LAMP = { ok: "#4ADE80", warn: "#FBBF24", idle: "#7C7C86", down: "#F87171" } as const;

type Door3DProps = {
  door: Door;
  position: [number, number, number];
  rotationY: number;
  state: DoorState;
  /** The visitor is looking at it, close enough to open. */
  targeted: boolean;
  /** The room's light (v1.3): on light walls the name plate turns dark to stay readable. */
  lightWalls?: boolean;
};

export function Door3D({ door, position, rotationY, state, targeted, lightWalls = false }: Door3DProps) {
  const hinge = useRef<Group>(null);
  const glow = useRef<MeshBasicMaterial>(null);
  const rattleStart = useRef<number | null>(null);
  const { width, height } = ROOM.door;
  // A product under maintenance (v1.6) is amber; a door the owner locked, red.
  const lamp = door.maintenance ? LAMP.warn : door.locked ? LAMP.down : LAMP[PROJECT_STATUS_META[door.status].tone];
  const panelWord = door.maintenance ? "MAINTENANCE" : door.locked ? "LOCKED" : door.comingSoon ? "COMING SOON" : null;

  useFrame(({ clock }, delta) => {
    if (!hinge.current) return;
    let target = 0;
    if (state === "open") target = -1.75;
    if (state === "rattle") {
      rattleStart.current ??= clock.elapsedTime;
      const t = clock.elapsedTime - rattleStart.current;
      target = t < 0.6 ? Math.sin(t * 40) * 0.04 * (1 - t / 0.6) : 0;
    } else {
      rattleStart.current = null;
    }
    // Ease toward the target (framerate-independent).
    hinge.current.rotation.y += (target - hinge.current.rotation.y) * Math.min(1, delta * (state === "rattle" ? 30 : 4));
    // The frame's light strips brighten while the door is aimed at.
    if (glow.current) glow.current.opacity += ((targeted ? 1 : 0.55) - glow.current.opacity) * Math.min(1, delta * 8);
  });

  const jamb = 0.12;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* The doorway's light, behind the panel */}
      <mesh position={[0, height / 2, -0.06]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={door.comingSoon ? "#26252c" : door.accentColor} toneMapped={false} />
      </mesh>

      {/* Frame */}
      <group>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * (width / 2 + jamb / 2), (height + jamb) / 2, 0]}>
            <boxGeometry args={[jamb, height + jamb, 0.22]} />
            <meshStandardMaterial color="#17161d" roughness={0.6} metalness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, height + jamb / 2, 0]}>
          <boxGeometry args={[width + jamb * 2, jamb, 0.22]} />
          <meshStandardMaterial color="#17161d" roughness={0.6} metalness={0.4} />
        </mesh>
        {/* Light strips in the project's colour, along the inside of the frame */}
        {[
          { p: [-width / 2 - 0.005, height / 2, 0.112] as const, s: [0.018, height, 0.004] as const },
          { p: [width / 2 + 0.005, height / 2, 0.112] as const, s: [0.018, height, 0.004] as const },
          { p: [0, height + 0.005, 0.112] as const, s: [width + 0.028, 0.018, 0.004] as const },
        ].map(({ p, s }, i) => (
          <mesh key={i} position={p}>
            <boxGeometry args={s} />
            <meshBasicMaterial ref={i === 0 ? glow : undefined} color={door.accentColor} toneMapped={false} transparent opacity={0.55} />
          </mesh>
        ))}
      </group>

      {/* The panel swings on a hinge at its left edge */}
      <group ref={hinge} position={[-width / 2, 0, 0]}>
        <mesh position={[width / 2, height / 2, 0]}>
          <boxGeometry args={[width - 0.01, height - 0.01, 0.06]} />
          <meshStandardMaterial color="#141319" roughness={0.45} metalness={0.25} />
        </mesh>
        {/* A thin inset line in the project's colour */}
        <mesh position={[width / 2, height / 2, 0.031]}>
          <planeGeometry args={[width - 0.3, height - 0.3]} />
          <meshBasicMaterial color={door.accentColor} toneMapped={false} transparent opacity={0.07} />
        </mesh>
        {/* Handle */}
        <mesh position={[width - 0.14, 1.05, 0.06]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.12, 12]} />
          <meshStandardMaterial color="#d6d6de" roughness={0.3} metalness={0.9} />
        </mesh>
        {panelWord ? (
          <Text font={FONT_MEDIUM} position={[width / 2, 1.74, 0.035]} fontSize={0.085} letterSpacing={0.18} color={door.maintenance ? "#FBBF24" : door.locked ? "#F87171" : "#a3a3ad"} anchorX="center" anchorY="middle">
            {panelWord}
          </Text>
        ) : null}
        {/* The door's words (v1.5): at eye level, swinging with the panel. */}
        {door.description ? (
          <Text
            font={FONT_MEDIUM}
            position={[width / 2, panelWord ? 1.6 : 1.68, 0.035]}
            fontSize={0.06}
            lineHeight={1.35}
            maxWidth={width - 0.36}
            color="#c9c9d1"
            anchorX="center"
            anchorY="top"
            textAlign="center"
          >
            {door.description}
          </Text>
        ) : null}
      </group>

      {/* Name plate and status */}
      <Text font={FONT_BOLD} position={[0, height + 0.5, 0.12]} fontSize={0.2} maxWidth={2.6} color={lightWalls ? "#0a0a0c" : "#f4f4f6"} anchorX="center" anchorY="middle" textAlign="center">
        {door.name}
      </Text>
      <Text font={FONT_MEDIUM} position={[0.06, height + 0.25, 0.12]} fontSize={0.085} letterSpacing={0.12} color={lightWalls ? "#3f3f46" : "#a3a3ad"} anchorX="center" anchorY="middle">
        {`${door.maintenance ? "MAINTENANCE" : door.locked ? "CLOSED" : PROJECT_STATUS_META[door.status].label.toUpperCase()}${door.version ? ` · ${door.version}` : ""}`}
      </Text>
      <mesh position={[-0.62, height + 0.25, 0.12]}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshBasicMaterial color={lamp} toneMapped={false} />
      </mesh>
    </group>
  );
}
