/**
 * components/museum/live/MuseumAvatar.tsx — a visitor's character in the
 * Museum Room: rounded and Roblox-like, built from simple shapes, so there's
 * nothing to download.
 *
 * Ported from kalamari.arts (gallery/museum/components/live/MuseumAvatar.tsx)
 * unchanged but for RoundedBoxGeometry, which comes from three itself here
 * (three-stdlib is only a dependency of drei's). Used by LiveLayer (everyone
 * in the room, and your own character in third person) and CharacterPanel's
 * turning preview.
 *
 * Feet at y = 0, facing −Z (the way the camera looks at yaw 0). Every
 * geometry is shared by every character; each character has only its own few
 * colours. Its pose is driven every frame from `motion` (a ref, never React
 * state): walking swings the arms and legs with the speed, standing breathes,
 * a jump raises the arms.
 */
"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { AvatarLook } from "@/lib/museum/live/profile";
import { ANIM_JUMP, type Anim } from "@/lib/museum/live/protocol";

export interface AvatarMotion {
  x: number;
  /** Feet. */
  y: number;
  z: number;
  /** Facing, radians (0 = -Z). */
  yaw: number;
  /** Metres per second over the ground, for the walk cycle. */
  speed: number;
  anim: Anim;
}

export const AVATAR_HEIGHT = 1.9;

// ── Shared geometry (created once, on first use) ────────────────────────────

let shared: ReturnType<typeof makeGeometry> | null = null;

function makeGeometry() {
  const half = (r: number, w = 24, h = 14) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2);
  return {
    torso: new RoundedBoxGeometry(0.5, 0.6, 0.28, 3, 0.08),
    thigh: new RoundedBoxGeometry(0.19, 0.44, 0.21, 2, 0.06),
    shin: new RoundedBoxGeometry(0.18, 0.4, 0.2, 2, 0.06),
    shoe: new RoundedBoxGeometry(0.21, 0.1, 0.3, 2, 0.04),
    upperArm: new RoundedBoxGeometry(0.14, 0.3, 0.15, 2, 0.05),
    foreArm: new RoundedBoxGeometry(0.13, 0.28, 0.14, 2, 0.05),
    hand: new THREE.SphereGeometry(0.066, 12, 10),
    neck: new THREE.CylinderGeometry(0.07, 0.08, 0.1, 12),
    head: new THREE.SphereGeometry(0.21, 28, 20),
    eye: new THREE.SphereGeometry(0.03, 12, 10),
    smile: new THREE.TorusGeometry(0.055, 0.012, 6, 18, Math.PI),
    ring: new THREE.TorusGeometry(0.03, 0.012, 6, 18),
    teeth: new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    cheek: new THREE.CircleGeometry(0.03, 14),
    shade: new RoundedBoxGeometry(0.1, 0.06, 0.02, 2, 0.01),
    hairCap: half(0.226),
    hairBack: new RoundedBoxGeometry(0.4, 0.44, 0.09, 2, 0.04),
    bun: new THREE.SphereGeometry(0.09, 14, 10),
    curl: new THREE.SphereGeometry(0.075, 10, 8),
    spike: new THREE.ConeGeometry(0.06, 0.17, 8),
    skirt: new THREE.CylinderGeometry(0.27, 0.37, 0.36, 20),
    hood: new THREE.TorusGeometry(0.16, 0.055, 8, 18, Math.PI),
    pocket: new RoundedBoxGeometry(0.3, 0.12, 0.03, 2, 0.015),
    capTop: new THREE.CylinderGeometry(0.218, 0.226, 0.11, 24),
    capBrim: new RoundedBoxGeometry(0.26, 0.025, 0.17, 2, 0.01),
    beanie: half(0.234),
    band: new THREE.TorusGeometry(0.228, 0.032, 8, 28),
    lens: new THREE.TorusGeometry(0.046, 0.011, 6, 18),
    bar: new THREE.BoxGeometry(0.06, 0.012, 0.012),
    phonesArc: new THREE.TorusGeometry(0.238, 0.022, 8, 24, Math.PI),
    earCup: new THREE.CylinderGeometry(0.065, 0.065, 0.06, 16),
    crownBase: new THREE.CylinderGeometry(0.16, 0.17, 0.08, 20, 1, true),
    crownPoint: new THREE.ConeGeometry(0.035, 0.08, 6),
    petal: new THREE.SphereGeometry(0.042, 10, 8),
  };
}

function geometry() {
  if (!shared) shared = makeGeometry();
  return shared;
}

let fixedMaterials: { dark: THREE.Material; white: THREE.Material; gold: THREE.Material; pink: THREE.Material; blush: THREE.Material; flowerMid: THREE.Material } | null = null;

function fixed() {
  if (!fixedMaterials) {
    fixedMaterials = {
      dark: new THREE.MeshStandardMaterial({ color: "#1d1a18", roughness: 0.5 }),
      white: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.4 }),
      gold: new THREE.MeshStandardMaterial({ color: "#f2c14e", roughness: 0.35, metalness: 0.6 }),
      pink: new THREE.MeshStandardMaterial({ color: "#f48fb1", roughness: 0.6 }),
      blush: new THREE.MeshBasicMaterial({ color: "#ff8a8a", transparent: true, opacity: 0.35, depthWrite: false }),
      flowerMid: new THREE.MeshStandardMaterial({ color: "#ffd54f", roughness: 0.6 }),
    };
  }
  return fixedMaterials;
}

function material(color: string) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
}

/** A slightly darker shade, for shoes' soles and hat brims. */
function shade(color: string, amount = 0.75): string {
  const c = new THREE.Color(color);
  c.multiplyScalar(amount);
  return `#${c.getHexString()}`;
}

// ── The character ───────────────────────────────────────────────────────────

export function MuseumAvatar({ look, motion, visible = true }: { look: AvatarLook; motion: MutableRefObject<AvatarMotion>; visible?: boolean }) {
  const g = geometry();
  const f = fixed();
  const mats = useMemo(
    () => ({
      skin: material(look.skin),
      hair: material(look.hairColor),
      top: material(look.topColor),
      bottom: material(look.bottomColor),
      shoes: material(look.shoes),
      sole: material(shade(look.shoes, 0.55)),
      hat: material(look.hat === "beanie" ? look.bottomColor : look.topColor),
      brim: material(shade(look.topColor, 0.7)),
    }),
    [look.skin, look.hairColor, look.topColor, look.bottomColor, look.shoes, look.hat]
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const shinL = useRef<THREE.Group>(null);
  const shinR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const elbowL = useRef<THREE.Group>(null);
  const elbowR = useRef<THREE.Group>(null);
  const phase = useRef(Math.random() * Math.PI * 2);
  const walk = useRef(0);
  const jump = useRef(0);

  useFrame((state, delta) => {
    const m = motion.current;
    const group = root.current;
    if (!group) return;
    group.position.set(m.x, m.y, m.z);
    group.rotation.y = m.yaw;
    const dt = Math.min(delta, 0.1);
    // Blend in and out of the walk instead of snapping.
    const walking = Math.min(1, m.speed / 3);
    walk.current += (walking - walk.current) * Math.min(1, dt * 8);
    jump.current += ((m.anim === ANIM_JUMP ? 1 : 0) - jump.current) * Math.min(1, dt * 10);
    phase.current += dt * (2.2 + m.speed * 1.9);
    const w = walk.current;
    const j = jump.current;
    const swing = Math.sin(phase.current) * 0.7 * w;
    const t = state.clock.elapsedTime;
    if (legL.current) legL.current.rotation.x = swing - j * 0.5;
    if (legR.current) legR.current.rotation.x = -swing + j * 0.2;
    if (shinL.current) shinL.current.rotation.x = Math.max(0, -swing) * 0.9 + j * 0.8;
    if (shinR.current) shinR.current.rotation.x = Math.max(0, swing) * 0.9 + j * 0.4;
    const idle = Math.sin(t * 1.6) * 0.04 * (1 - w);
    if (armL.current) {
      armL.current.rotation.x = -swing * 0.8 - j * 2.4;
      armL.current.rotation.z = 0.08 + idle + j * 0.3;
    }
    if (armR.current) {
      armR.current.rotation.x = swing * 0.8 - j * 2.4;
      armR.current.rotation.z = -0.08 - idle - j * 0.3;
    }
    if (elbowL.current) elbowL.current.rotation.x = -0.25 - w * 0.35;
    if (elbowR.current) elbowR.current.rotation.x = -0.25 - w * 0.35;
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(phase.current)) * 0.035 * w + Math.sin(t * 2) * 0.006 * (1 - w);
      body.current.rotation.y = Math.sin(phase.current) * 0.08 * w;
    }
  });

  const short = look.bottom !== "pants";
  const legMat = look.bottom === "skirt" ? mats.skin : mats.bottom;
  const shinMat = short ? mats.skin : mats.bottom;
  const upperArmMat = look.top === "tank" ? mats.skin : mats.top;
  const foreArmMat = look.top === "long" || look.top === "hoodie" ? mats.top : mats.skin;

  const leg = (side: 1 | -1, ref: typeof legL, shinRef: typeof shinL) => (
    <group ref={ref} position={[0.115 * side, 0.86, 0]}>
      <mesh geometry={g.thigh} material={legMat} position={[0, -0.21, 0]} castShadow={false} />
      <group ref={shinRef} position={[0, -0.42, 0]}>
        <mesh geometry={g.shin} material={shinMat} position={[0, -0.2, 0]} />
        <mesh geometry={g.shoe} material={mats.shoes} position={[0, -0.39, -0.04]} />
      </group>
    </group>
  );

  const arm = (side: 1 | -1, ref: typeof armL, elbowRef: typeof elbowL) => (
    <group ref={ref} position={[0.32 * side, 1.4, 0]}>
      <mesh geometry={g.upperArm} material={upperArmMat} position={[0, -0.14, 0]} />
      <group ref={elbowRef} position={[0, -0.29, 0]}>
        <mesh geometry={g.foreArm} material={foreArmMat} position={[0, -0.13, 0]} />
        <mesh geometry={g.hand} material={mats.skin} position={[0, -0.3, 0]} />
      </group>
    </group>
  );

  return (
    <group ref={root} visible={visible}>
      {leg(1, legL, shinL)}
      {leg(-1, legR, shinR)}
      {look.bottom === "skirt" && <mesh geometry={g.skirt} material={mats.bottom} position={[0, 0.72, 0]} />}
      <group ref={body}>
        <mesh geometry={g.torso} material={mats.top} position={[0, 1.15, 0]} />
        {look.top === "hoodie" && (
          <>
            <mesh geometry={g.hood} material={mats.top} position={[0, 1.47, 0.1]} rotation={[-0.4, 0, 0]} />
            <mesh geometry={g.pocket} material={mats.brim} position={[0, 1.0, -0.145]} />
          </>
        )}
        {arm(1, armL, elbowL)}
        {arm(-1, armR, elbowR)}
        <mesh geometry={g.neck} material={mats.skin} position={[0, 1.49, 0]} />
        <group position={[0, 1.69, 0]}>
          <mesh geometry={g.head} material={mats.skin} />
          <Face face={look.face} g={g} f={f} />
          <Hair style={look.hair} g={g} mat={mats.hair} />
          <Hat hat={look.hat} g={g} f={f} mat={mats.hat} brim={mats.brim} />
        </group>
      </group>
    </group>
  );
}

type Geo = ReturnType<typeof makeGeometry>;
type Fixed = ReturnType<typeof fixed>;

function Face({ face, g, f }: { face: AvatarLook["face"]; g: Geo; f: Fixed }) {
  const eyeY = 0.03;
  const z = -0.197;
  return (
    <group>
      {face === "cool" ? (
        <>
          <mesh geometry={g.shade} material={f.dark} position={[-0.075, eyeY, z - 0.01]} />
          <mesh geometry={g.shade} material={f.dark} position={[0.075, eyeY, z - 0.01]} />
          <mesh geometry={g.bar} material={f.dark} position={[0, eyeY + 0.01, z - 0.012]} />
        </>
      ) : (
        <>
          <mesh geometry={g.eye} material={f.dark} position={[-0.072, eyeY, z]} scale={face === "wow" ? 1.35 : 1} />
          <mesh geometry={g.eye} material={f.dark} position={[0.072, eyeY, z]} scale={face === "wow" ? 1.35 : 1} />
        </>
      )}
      {face === "wow" ? (
        <mesh geometry={g.ring} material={f.dark} position={[0, -0.075, z + 0.006]} />
      ) : face === "grin" ? (
        <mesh geometry={g.teeth} material={f.white} position={[0, -0.055, z + 0.01]} scale={[1.1, 0.8, 0.5]} />
      ) : (
        <mesh geometry={g.smile} material={f.dark} position={[face === "cool" ? 0.015 : 0, -0.05, z + 0.006]} rotation={[0, 0, Math.PI + (face === "cool" ? 0.25 : 0)]} />
      )}
      {face !== "cool" && (
        <>
          <mesh geometry={g.cheek} material={f.blush} position={[-0.12, -0.035, z + 0.03]} rotation={[0, Math.PI + 0.5, 0]} />
          <mesh geometry={g.cheek} material={f.blush} position={[0.12, -0.035, z + 0.03]} rotation={[0, Math.PI - 0.5, 0]} />
        </>
      )}
    </group>
  );
}

function Hair({ style, g, mat }: { style: AvatarLook["hair"]; g: Geo; mat: THREE.Material }) {
  if (style === "none") return null;
  return (
    <group>
      <mesh geometry={g.hairCap} material={mat} rotation={[0.32, 0, 0]} position={[0, 0.01, 0.012]} />
      {style === "long" && <mesh geometry={g.hairBack} material={mat} position={[0, -0.17, 0.15]} />}
      {style === "bun" && <mesh geometry={g.bun} material={mat} position={[0, 0.2, 0.12]} />}
      {style === "curly" &&
        Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2;
          return <mesh key={i} geometry={g.curl} material={mat} position={[Math.cos(a) * 0.17, 0.12 + (i % 2) * 0.05, Math.sin(a) * 0.17 + 0.03]} />;
        })}
      {style === "spiky" &&
        Array.from({ length: 6 }, (_, i) => {
          const a = ((i - 2.5) / 6) * 1.6;
          return <mesh key={i} geometry={g.spike} material={mat} position={[Math.sin(a) * 0.12, 0.2, 0.02 + Math.abs(a) * 0.04]} rotation={[0.35, 0, -a * 0.6]} />;
        })}
    </group>
  );
}

function Hat({ hat, g, f, mat, brim }: { hat: AvatarLook["hat"]; g: Geo; f: Fixed; mat: THREE.Material; brim: THREE.Material }) {
  switch (hat) {
    case "cap":
      return (
        <group position={[0, 0.13, 0]}>
          <mesh geometry={g.capTop} material={mat} />
          <mesh geometry={g.capBrim} material={brim} position={[0, -0.045, -0.2]} />
        </group>
      );
    case "beanie":
      return (
        <group position={[0, 0.03, 0.005]}>
          <mesh geometry={g.beanie} material={mat} />
          <mesh geometry={g.band} material={mat} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      );
    case "glasses":
      return (
        <group position={[0, 0.03, -0.205]}>
          <mesh geometry={g.lens} material={f.dark} position={[-0.075, 0, 0]} />
          <mesh geometry={g.lens} material={f.dark} position={[0.075, 0, 0]} />
          <mesh geometry={g.bar} material={f.dark} />
        </group>
      );
    case "headphones":
      return (
        <group>
          <mesh geometry={g.phonesArc} material={f.dark} position={[0, 0.0, 0]} />
          <mesh geometry={g.earCup} material={mat} position={[-0.225, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} />
          <mesh geometry={g.earCup} material={mat} position={[0.225, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} />
        </group>
      );
    case "crown":
      return (
        <group position={[0, 0.2, 0]}>
          <mesh geometry={g.crownBase} material={f.gold} />
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2;
            return <mesh key={i} geometry={g.crownPoint} material={f.gold} position={[Math.cos(a) * 0.16, 0.075, Math.sin(a) * 0.16]} />;
          })}
        </group>
      );
    case "flower":
      return (
        <group position={[0.16, 0.12, -0.06]} rotation={[0, 0, -0.5]}>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return <mesh key={i} geometry={g.petal} material={f.pink} position={[Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0]} />;
          })}
          <mesh geometry={g.petal} material={f.flowerMid} scale={0.8} position={[0, 0, -0.01]} />
        </group>
      );
    default:
      return null;
  }
}
