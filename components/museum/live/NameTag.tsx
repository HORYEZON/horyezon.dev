/**
 * components/museum/live/NameTag.tsx — a character's name over their head,
 * Minecraft-style, and their last chat line as a speech bubble above it.
 *
 * Ported from kalamari.arts (gallery/museum/components/live/NameTag.tsx). The
 * name is in the colour its visitor picked, on a translucent dark plate that
 * always faces the camera; the bubble shows for a few seconds when the admin
 * has bubbles on. Both use the Museum Room's own local font (Space Grotesk,
 * .ttf: troika can't read .woff2), never troika's default, which would fetch
 * a font from a CDN (blocked by the CSP) and hold the scene while it tried.
 */
"use client";

import { Billboard, Text } from "@react-three/drei";
import { useState } from "react";

const FONT = "/fonts/SpaceGrotesk-Bold.ttf";
const TAG_SIZE = 0.15;
const BUBBLE_SIZE = 0.13;
const BUBBLE_MAX_WIDTH = 2.1;

interface Box {
  w: number;
  h: number;
}

function measured(info: { blockBounds?: number[] } | undefined): Box | null {
  const b = info?.blockBounds;
  if (!b || b.length < 4) return null;
  return { w: b[2] - b[0], h: b[3] - b[1] };
}

export function NameTag({ name, color, height, bubble }: { name: string; color: string; height: number; bubble: string | null }) {
  const [tag, setTag] = useState<Box | null>(null);
  const [cloud, setCloud] = useState<Box | null>(null);

  return (
    <Billboard position={[0, height, 0]}>
      {tag && name ? (
        <mesh position={[0, 0, -0.005]} renderOrder={1}>
          <planeGeometry args={[tag.w + 0.14, tag.h + 0.07]} />
          <meshBasicMaterial color="#000000" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      ) : null}
      <Text
        font={FONT}
        fontSize={TAG_SIZE}
        color={color}
        anchorX="center"
        anchorY="middle"
        maxWidth={3}
        renderOrder={2}
        onSync={(mesh) => setTag(measured((mesh as unknown as { textRenderInfo?: { blockBounds?: number[] } }).textRenderInfo))}
      >
        {name}
      </Text>
      {bubble ? (
        <group position={[0, 0.2 + (cloud ? cloud.h / 2 : 0.1), 0]}>
          {cloud ? (
            <>
              <mesh position={[0, 0, -0.005]} renderOrder={1}>
                <planeGeometry args={[cloud.w + 0.2, cloud.h + 0.14]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.94} depthWrite={false} />
              </mesh>
              {/* The bubble's tail, pointing down at the name. */}
              <mesh position={[0, -(cloud.h + 0.14) / 2 - 0.035, -0.005]} rotation={[0, 0, Math.PI]} renderOrder={1}>
                <circleGeometry args={[0.07, 3]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.94} depthWrite={false} />
              </mesh>
            </>
          ) : null}
          <Text
            font={FONT}
            fontSize={BUBBLE_SIZE}
            color="#0b0a0e"
            anchorX="center"
            anchorY="middle"
            textAlign="center"
            maxWidth={BUBBLE_MAX_WIDTH}
            lineHeight={1.2}
            renderOrder={2}
            onSync={(mesh) => setCloud(measured((mesh as unknown as { textRenderInfo?: { blockBounds?: number[] } }).textRenderInfo))}
          >
            {bubble}
          </Text>
        </group>
      ) : null}
    </Billboard>
  );
}
