/**
 * components/museum/CallingCard3D.tsx — the Calling Card on the Museum
 * Room's wall (v1.5).
 *
 * Ported from kalamari.arts (app/(public)/gallery/museum/components/
 * AboutRoomContents.tsx, CallingCardDisplay): walk up and the card turns over
 * to show its back, walk away and it turns back. It's kalamari's "flat flip"
 * (their owner's pick, 11/23/26): rather than spinning round its middle,
 * which would swing half of it through the wall, the card narrows to its
 * edge, swaps faces there and opens again, standing a few centimetres off
 * the wall mid-turn, each face dimming as it goes edge-on. The flip is
 * latched (on past 55% focus, off under 20%) so it always finishes a turn.
 *
 * Fitted to this room: the card takes its picture's own shape (1.75 m wide at
 * size 1×), hangs where Admin → Museum Room → Scene editor puts it (an angle
 * round the wall, a height, a size; lib/museum/scene.ts does the maths), and
 * "focus" is simply how near the camera is. The frame lights up in the
 * logo's sky blue as you come close, and `selected` lights it fully (the
 * editor's selection).
 */
"use client";

import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { Color, FrontSide, SRGBColorSpace, TextureLoader, type Group, type Mesh, type MeshStandardMaterial, type Texture } from "three";
import { cardPlacement, cardSize, clampCardHeight } from "@/lib/museum/scene";

const FONT_MEDIUM = "/fonts/SpaceGrotesk-Medium.ttf";
const FLIP_MS = 700;
/** How far the card stands off the wall at the middle of its flat flip, metres. */
const FLIP_LIFT = 0.06;
/** How dark a face gets edge-on (1 = not at all). */
const FLIP_SHADE = 0.55;
const PLACEHOLDER = "#d8d3c6";
const GLOW = "#7AD6FA";
/** Within this distance (metres) the card is fully "in focus"; beyond FOCUS_FAR, not at all. */
const FOCUS_NEAR = 2.4;
const FOCUS_FAR = 4.6;

/** Loads a picture as a texture; null while loading or when the host won't allow it (no CORS). */
function useTexture(url: string | null): Texture | null {
  const [texture, setTexture] = useState<Texture | null>(null);
  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }
    let cancelled = false;
    const loader = new TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (loaded) => {
        if (cancelled) return loaded.dispose();
        loaded.colorSpace = SRGBColorSpace;
        loaded.anisotropy = 4;
        setTexture(loaded);
      },
      undefined,
      () => {
        if (!cancelled) setTexture(null);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [url]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

export type CallingCard3DProps = {
  front: string;
  back: string | null;
  /** Radians round the room (lib/museum/scene.ts → cardAngle). */
  angle: number;
  /** The card's middle above the floor, metres (kept inside the wall). */
  height: number;
  scale: number;
  wallRadius: number;
  wallHeight: number;
  /** The room's light: on light walls the label turns dark. */
  lightWalls?: boolean;
  /** The editor's selection: the frame lights up fully. */
  selected?: boolean;
  /** The editor's preview: show this side and skip the walk-up flip. */
  side?: "front" | "back";
};

export function CallingCard3D({ front, back, angle, height, scale, wallRadius, wallHeight, lightWalls = false, selected = false, side }: CallingCard3DProps) {
  const frontTex = useTexture(front);
  const backTex = useTexture(back);
  const image = frontTex?.image as { width?: number; height?: number } | undefined;
  const aspect = image?.width && image.height ? image.width / image.height : 1.75;
  const size = cardSize(aspect, scale);
  const y = clampCardHeight(height, size.height, wallHeight);
  const place = cardPlacement(angle, y, size.width, wallRadius);

  const flipGroup = useRef<Group>(null);
  const frameMat = useRef<MeshStandardMaterial>(null);
  const frontMesh = useRef<Mesh>(null);
  const backMesh = useRef<Mesh>(null);
  const frontMat = useRef<MeshStandardMaterial>(null);
  const backMat = useRef<MeshStandardMaterial>(null);
  const flipAngle = useRef(0);
  const flipped = useRef(false);
  const frontBase = useMemo(() => new Color(frontTex ? "#ffffff" : PLACEHOLDER), [frontTex]);
  const backBase = useMemo(() => new Color(backTex ? "#ffffff" : PLACEHOLDER), [backTex]);

  useFrame(({ camera }, delta) => {
    // Focus: 1 close up, 0 far away (smoothstep on the floor-plan distance).
    const distance = Math.hypot(camera.position.x - place.x, camera.position.z - place.z);
    const t = Math.min(Math.max((FOCUS_FAR - distance) / (FOCUS_FAR - FOCUS_NEAR), 0), 1);
    const focus = side ? 0 : t * t * (3 - 2 * t);

    if (side) flipped.current = side === "back" && Boolean(back);
    else if (back) {
      if (!flipped.current && focus > 0.55) flipped.current = true;
      else if (flipped.current && focus < 0.2) flipped.current = false;
    }
    const target = back && flipped.current ? Math.PI : 0;
    if (Math.abs(flipAngle.current - target) < 0.002) flipAngle.current = target;
    else flipAngle.current += (target - flipAngle.current) * Math.min(delta * (1000 / FLIP_MS), 1);

    if (flipGroup.current) {
      const zoom = 1 + 0.04 * focus;
      const open = Math.abs(Math.cos(flipAngle.current));
      // Never quite zero: a zero-width mesh can't be lit or picked.
      flipGroup.current.scale.set(zoom * Math.max(open, 0.002), zoom, zoom);
      flipGroup.current.position.z = Math.sin(flipAngle.current) * FLIP_LIFT;
      const showBack = Boolean(back) && flipAngle.current > Math.PI / 2;
      if (frontMesh.current) frontMesh.current.visible = !showBack;
      if (backMesh.current) backMesh.current.visible = showBack;
      const face = showBack ? backMat.current : frontMat.current;
      if (face) face.color.setScalar(FLIP_SHADE + (1 - FLIP_SHADE) * open).multiply(showBack ? backBase : frontBase);
    }
    if (frameMat.current) frameMat.current.emissiveIntensity = selected ? 1.2 : 0.9 * focus;
  });

  return (
    <group position={[place.x, place.y, place.z]} rotation={[0, place.rotationY, 0]}>
      <group ref={flipGroup}>
        <mesh>
          <boxGeometry args={[size.width + 0.1, size.height + 0.1, 0.04]} />
          <meshStandardMaterial ref={frameMat} color="#17161d" roughness={0.55} metalness={0.3} emissive={GLOW} emissiveIntensity={0} />
        </mesh>
        <mesh ref={frontMesh} position={[0, 0, 0.021]}>
          <planeGeometry args={[size.width, size.height]} />
          <meshStandardMaterial ref={frontMat} key={frontTex ? frontTex.uuid : "front"} map={frontTex} color={frontTex ? "#ffffff" : PLACEHOLDER} roughness={0.9} toneMapped={false} side={FrontSide} />
        </mesh>
        {/* The back sits on the same side as the front: the flat flip swaps faces edge-on, it never turns round. */}
        {back ? (
          <mesh ref={backMesh} position={[0, 0, 0.021]} visible={false}>
            <planeGeometry args={[size.width, size.height]} />
            <meshStandardMaterial ref={backMat} key={backTex ? backTex.uuid : "back"} map={backTex} color={backTex ? "#ffffff" : PLACEHOLDER} roughness={0.9} toneMapped={false} side={FrontSide} />
          </mesh>
        ) : null}
      </group>
      <Text font={FONT_MEDIUM} position={[0, -(size.height / 2 + 0.2), 0.03]} fontSize={0.085} letterSpacing={0.18} color={lightWalls ? "#3f3f46" : "#a3a3ad"} anchorX="center" anchorY="middle">
        CALLING CARD
      </Text>
    </group>
  );
}
