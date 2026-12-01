/**
 * components/admin/LogoMuseumPreview.tsx — the Museum Room's ceiling ring,
 * live, for the Logo Studio's "Actual preview".
 *
 * The real room (components/museum/Room.tsx) with the studio's unsaved logo,
 * seen from where a visitor stands, looking up at the ring. Loaded only when
 * that preview is opened, so three.js never weighs on the admin otherwise.
 */
"use client";

import { Canvas } from "@react-three/fiber";
import { Room } from "@/components/museum/Room";
import type { LogoStyle } from "@/lib/brand";
import { ROOM } from "@/lib/museum/layout";

export default function LogoMuseumPreview({ logo }: { logo: LogoStyle }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ fov: 70, near: 0.05, far: 60, position: [0, ROOM.eyeHeight, 3.4] }}
      onCreated={({ camera }) => camera.lookAt(0, ROOM.height - 0.6, 0)}
      aria-label="The Museum Room's ceiling ring with this logo"
    >
      <Room doorAngles={[]} logo={logo} />
    </Canvas>
  );
}
