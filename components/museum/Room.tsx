/**
 * components/museum/Room.tsx — the rotunda: walls, floor, and the Horyezon
 * ring as the ceiling light (and again, inlaid in the floor).
 *
 * Built from simple geometry with glowing (unlit) materials and a handful of
 * lights: no models to download, no shadows, no post-processing. It has to
 * run on a mid-range phone.
 *
 * The ceiling ring follows Admin → Logo: its two bands are separate rings in
 * the logo's colours and thickness (the Museum Room's own thickness, if it
 * has one), turning at the logo's speeds and directions times the Museum
 * Room's own speed (still when that place is set to still, or the visitor
 * asks for reduced motion).
 *
 * Light (v1.3, kalamari's Light / Dim / Dark, the L key): the background,
 * fog, lights and the wall, floor and ceiling colours follow a preset from
 * lib/museum/settings.ts. Dark is the room as it always was.
 */
"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { BackSide, type Group } from "three";
import { BRAND, DEFAULT_LOGO, RING, placeThickness, type LogoStyle, type RingStyle } from "@/lib/brand";
import { MUSEUM_SIZE, type RoomSize } from "@/lib/museum/layout";
import { LIGHT_PRESETS, type LightMode } from "@/lib/museum/settings";

/** The logo's break as [start°, length°] arcs: the ring, then two dashes. */
function ringArcs(): Array<[number, number]> {
  const [main, gap1, dash1, gap2, dash2] = RING.patternDeg;
  return [
    [0, main],
    [main + gap1, dash1],
    [main + gap1 + dash1 + gap2, dash2],
  ];
}

const DEG = Math.PI / 180;

/** One band of the ceiling ring: the arcs of its break, turning on its own. */
function TurningBand({ radius, thickness, style, speedFactor, still }: { radius: number; thickness: number; style: RingStyle; speedFactor: number; still: boolean }) {
  const ref = useRef<Group>(null);
  // Radians per second; the logo turns clockwise seen from below, as on screen.
  const speed = still || !style.seconds ? 0 : ((2 * Math.PI * speedFactor) / style.seconds) * (style.direction === "cw" ? -1 : 1);
  useFrame((_, delta) => {
    if (ref.current && speed) ref.current.rotation.z += speed * delta;
  });
  return (
    <group ref={ref}>
      {ringArcs().map(([start, length]) => (
        <mesh key={start} rotation={[0, 0, start * DEG]}>
          <torusGeometry args={[radius, thickness, 12, 160, length * DEG]} />
          <meshBasicMaterial color={style.color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** The ring as glowing tori hanging flat from the ceiling: two bands, like the logo. */
export function CeilingRing({ radius, y, logo = DEFAULT_LOGO }: { radius: number; y: number; logo?: LogoStyle }) {
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  // There's nothing to point at on a ceiling: "on hover" turns it like "always".
  const { trigger, speed } = logo.places.museum;
  const still = reducedMotion || trigger === "still";
  const thickness = placeThickness(logo, "museum");
  // The bands' centres move apart as they thicken, so two fat tubes sit side
  // by side like the logo's bands instead of running through each other.
  const spacing = 0.13 * ((thickness.outer + thickness.inner) / 2);
  return (
    // Flat (torus is drawn in XY), turned so the break sits where the logo has it.
    <group position={[0, y, 0]} rotation={[-Math.PI / 2, 0, RING.startDeg * DEG]}>
      <TurningBand radius={radius} thickness={0.055 * thickness.outer} style={logo.outer} speedFactor={speed} still={still} />
      <TurningBand radius={radius - spacing} thickness={0.05 * thickness.inner} style={logo.inner} speedFactor={speed} still={still} />
    </group>
  );
}

/** The same ring, inlaid in the floor as two thin flat bands. */
function FloorRing({ radius, logo }: { radius: number; logo: LogoStyle }) {
  return (
    <group position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, RING.startDeg * DEG]}>
      {ringArcs().map(([start, length]) => (
        <group key={start}>
          <mesh>
            <ringGeometry args={[radius, radius + 0.07, 160, 1, start * DEG, length * DEG]} />
            <meshBasicMaterial color={logo.outer.color} toneMapped={false} transparent opacity={0.55} />
          </mesh>
          <mesh>
            <ringGeometry args={[radius - 0.07, radius, 160, 1, start * DEG, length * DEG]} />
            <meshBasicMaterial color={logo.inner.color} toneMapped={false} transparent opacity={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Room({ doorAngles, logo = DEFAULT_LOGO, size = MUSEUM_SIZE, light = "dark" }: { doorAngles: number[]; logo?: LogoStyle; size?: RoomSize; light?: LightMode }) {
  const { radius, height } = size;
  const preset = LIGHT_PRESETS[light];
  // On a light ceiling a white outer band would vanish: it turns ink there, as the logo does in the site's light theme.
  const ringLogo = light === "light" && logo.outer.color.toLowerCase() === BRAND.white.toLowerCase() ? { ...logo, outer: { ...logo.outer, color: "#0a0a0c" } } : logo;
  // Thin vertical light strips halfway between neighbouring doors.
  const stripAngles = doorAngles.map((angle, i) => {
    const next = doorAngles[(i + 1) % doorAngles.length] + (i === doorAngles.length - 1 ? 2 * Math.PI : 0);
    return (angle + next) / 2;
  });

  return (
    <>
      <color attach="background" args={[preset.background]} />
      <fog attach="fog" args={[preset.background, preset.fog[0], preset.fog[1]]} />

      <ambientLight intensity={preset.ambient} />
      <hemisphereLight args={[preset.sky, preset.ground, preset.hemisphere]} />
      <pointLight position={[0, height - 0.4, 0]} intensity={preset.point} distance={14} decay={1.4} color="#dff5ff" />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 96]} />
        <meshStandardMaterial color={preset.floor} roughness={0.72} metalness={0.15} />
      </mesh>
      <FloorRing radius={radius * 0.28} logo={ringLogo} />

      {/* Wall: an open cylinder seen from inside */}
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[radius, radius, height, 128, 1, true]} />
        <meshStandardMaterial color={preset.wall} roughness={0.9} side={BackSide} />
      </mesh>

      {/* A soft light line where the wall meets the floor */}
      <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius - 0.02, 0.012, 6, 192]} />
        <meshBasicMaterial color={BRAND.sky} toneMapped={false} transparent opacity={0.45} />
      </mesh>

      {/* Ceiling */}
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 96]} />
        <meshStandardMaterial color={preset.ceiling} roughness={1} />
      </mesh>
      <CeilingRing radius={radius * 0.35} y={height - 0.35} logo={ringLogo} />

      {stripAngles.map((angle) => (
        <mesh key={angle} position={[(radius - 0.03) * Math.sin(angle), 2.1, -(radius - 0.03) * Math.cos(angle)]} rotation={[0, -angle, 0]}>
          <boxGeometry args={[0.025, 3.2, 0.01]} />
          <meshBasicMaterial color={BRAND.white} toneMapped={false} transparent opacity={0.18} />
        </mesh>
      ))}
    </>
  );
}
