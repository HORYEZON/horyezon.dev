/**
 * components/museum/hud/Room360Capture.tsx — "360° photo" from inside the
 * <Canvas>.
 *
 * Ported from kalamari.arts (gallery/museum/components/Room360Capture.tsx),
 * trimmed to one room: the photo is taken from the visitor's own eyes (the
 * rig's camera, even in third person), facing where they look, with the
 * Filter Vision look baked in. lib/museum/panorama360.ts renders, converts
 * and tags it so Facebook and Google Photos show it as a draggable 360°.
 */
"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, type MutableRefObject } from "react";
import * as THREE from "three";
import { capturePanorama360, pickPanoramaWidth, type Panorama360Result } from "@/lib/museum/panorama360";

export type Share360Fn = () => Promise<Panorama360Result | null>;

export function Room360Capture({ shareRef, lowEnd, filterCss }: { shareRef: MutableRefObject<Share360Fn | null>; lowEnd: boolean; filterCss: string | null }) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    shareRef.current = async () => {
      const position = camera.getWorldPosition(new THREE.Vector3());
      const dir = camera.getWorldDirection(new THREE.Vector3());
      return capturePanorama360(gl, scene, {
        position,
        headingRad: Math.atan2(dir.x, -dir.z),
        slug: "museum-room",
        width: pickPanoramaWidth(lowEnd),
        filterCss: filterCss ?? undefined,
      });
    };
    return () => {
      shareRef.current = null;
    };
  }, [gl, scene, camera, shareRef, lowEnd, filterCss]);

  return null;
}
