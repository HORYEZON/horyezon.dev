/**
 * components/museum/hud/MiniMap.tsx — the radar card in the corner of the
 * Museum Room (v1.3): the round wall, the doors (the one you're aiming at
 * glows), other visitors, and you as a wedge pointing where you look.
 *
 * kalamari.arts' Minimap HUD (MiniMapHud.tsx + MiniMapTracker.tsx), fitted to
 * one round room. The same split:
 *   - MiniMapTracker, inside the <Canvas>, writes where the visitor stands
 *     into a ref every frame (no React state);
 *   - MiniMapHud, a plain 2D canvas outside it, redraws from that ref on
 *     every animation frame;
 *   - drawMinimap() does the drawing, and Admin → Museum Room's preview calls
 *     it too, so the preview is the real thing (kalamari's reason: a mock
 *     would drift from what it stands for).
 * Its size, colours and label come from Admin → Museum Room (MinimapConfig).
 */
"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { LiveClient } from "@/lib/museum/live/client";
import type { MinimapConfig } from "@/lib/museum/settings";
import { drawMinimap, type MiniMapFrame, type MiniMapRoom } from "./drawMinimap";

export type { MiniMapFrame, MiniMapRoom };

/** Inside the <Canvas>: copies where the visitor is into `frameRef` every frame. */
export function MiniMapTracker({ frameRef }: { frameRef: MutableRefObject<MiniMapFrame> }) {
  const camera = useThree((state) => state.camera);
  const dir = useRef(new THREE.Vector3());
  useFrame(() => {
    camera.getWorldDirection(dir.current);
    frameRef.current.x = camera.position.x;
    frameRef.current.z = camera.position.z;
    frameRef.current.yaw = Math.atan2(-dir.current.x, -dir.current.z);
  });
  return null;
}

/** Outside the <Canvas>: the card itself, redrawn every animation frame. */
export function MiniMapHud({ frameRef, room, client, config, compact }: { frameRef: MutableRefObject<MiniMapFrame>; room: MiniMapRoom; client: LiveClient | null; config: MinimapConfig; compact: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = Math.round(config.width * (compact ? 0.62 : 1));
  const height = Math.round(config.height * (compact ? 0.62 : 1));

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    let raf = 0;
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const peers = client ? Array.from(client.peers.values(), (peer) => (peer.view.ready ? { x: peer.view.x, z: peer.view.z } : { x: peer.target.x, z: peer.target.z })) : [];
      drawMinimap(ctx, width, height, frameRef.current, room, peers, config);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [width, height, frameRef, room, client, config]);

  return (
    <div className="pointer-events-none rounded-2xl border border-white/10 bg-black/45 p-1 backdrop-blur-md" aria-hidden="true">
      <canvas ref={canvasRef} style={{ width, height }} />
    </div>
  );
}
