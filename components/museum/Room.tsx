/**
 * components/museum/Room.tsx — the rotunda: walls, floor, and the Horyezon
 * ring as the ceiling light (and again, inlaid in the floor).
 *
 * Built from simple geometry with glowing (unlit) materials and a handful of
 * lights: no models to download, no shadows, no post-processing. It has to
 * run on a mid-range phone.
 */
"use client";

import { BackSide } from "three";
import { BRAND, RING } from "@/lib/brand";
import { ROOM } from "@/lib/museum/layout";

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

/** The ring as glowing tori hanging flat from the ceiling. */
function CeilingRing({ radius, y }: { radius: number; y: number }) {
  return (
    // Flat (torus is drawn in XY), turned so the break sits where the logo has it.
    <group position={[0, y, 0]} rotation={[-Math.PI / 2, 0, RING.startDeg * DEG]}>
      {ringArcs().map(([start, length]) => (
        <group key={start} rotation={[0, 0, start * DEG]}>
          <mesh>
            <torusGeometry args={[radius, 0.055, 12, 160, length * DEG]} />
            <meshBasicMaterial color={BRAND.white} toneMapped={false} />
          </mesh>
          <mesh>
            <torusGeometry args={[radius - 0.13, 0.05, 12, 160, length * DEG]} />
            <meshBasicMaterial color={BRAND.sky} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** The same ring, inlaid in the floor as two thin flat bands. */
function FloorRing({ radius }: { radius: number }) {
  return (
    <group position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, RING.startDeg * DEG]}>
      {ringArcs().map(([start, length]) => (
        <group key={start}>
          <mesh>
            <ringGeometry args={[radius, radius + 0.07, 160, 1, start * DEG, length * DEG]} />
            <meshBasicMaterial color={BRAND.white} toneMapped={false} transparent opacity={0.55} />
          </mesh>
          <mesh>
            <ringGeometry args={[radius - 0.07, radius, 160, 1, start * DEG, length * DEG]} />
            <meshBasicMaterial color={BRAND.sky} toneMapped={false} transparent opacity={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Room({ doorAngles }: { doorAngles: number[] }) {
  const { radius, height } = ROOM;
  // Thin vertical light strips halfway between neighbouring doors.
  const stripAngles = doorAngles.map((angle, i) => {
    const next = doorAngles[(i + 1) % doorAngles.length] + (i === doorAngles.length - 1 ? 2 * Math.PI : 0);
    return (angle + next) / 2;
  });

  return (
    <>
      <color attach="background" args={[BRAND.black]} />
      <fog attach="fog" args={[BRAND.black, 8, 20]} />

      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#cdefff", "#08070b", 0.7]} />
      <pointLight position={[0, height - 0.4, 0]} intensity={26} distance={14} decay={1.4} color="#dff5ff" />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 96]} />
        <meshStandardMaterial color="#0c0b10" roughness={0.72} metalness={0.15} />
      </mesh>
      <FloorRing radius={2.1} />

      {/* Wall: an open cylinder seen from inside */}
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[radius, radius, height, 128, 1, true]} />
        <meshStandardMaterial color="#15141b" roughness={0.9} side={BackSide} />
      </mesh>

      {/* A soft light line where the wall meets the floor */}
      <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius - 0.02, 0.012, 6, 192]} />
        <meshBasicMaterial color={BRAND.sky} toneMapped={false} transparent opacity={0.45} />
      </mesh>

      {/* Ceiling */}
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 96]} />
        <meshStandardMaterial color="#09080c" roughness={1} />
      </mesh>
      <CeilingRing radius={2.6} y={height - 0.35} />

      {stripAngles.map((angle) => (
        <mesh key={angle} position={[(radius - 0.03) * Math.sin(angle), 2.1, -(radius - 0.03) * Math.cos(angle)]} rotation={[0, -angle, 0]}>
          <boxGeometry args={[0.025, 3.2, 0.01]} />
          <meshBasicMaterial color={BRAND.white} toneMapped={false} transparent opacity={0.18} />
        </mesh>
      ))}
    </>
  );
}
