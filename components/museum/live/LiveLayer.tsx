/**
 * components/museum/live/LiveLayer.tsx — everything Multiplayer puts inside
 * the Museum Room's <Canvas>. Loaded with the room only when the admin has
 * Multiplayer or "My character" on.
 *
 * Ported from kalamari.arts (gallery/museum/components/live/LiveLayer.tsx),
 * fitted to one round room instead of a corridor of boxes:
 *
 * - SelfTracker: where the visitor's own character stands, faces and how fast
 *   it moves, read from the camera PlayerRig moves every frame. Sent to the
 *   live server (the client throttles it) and used by their own character.
 * - ThirdPersonCamera: in third person the scene is drawn from a second camera
 *   about 3 m behind the visitor. PlayerRig's camera keeps doing everything it
 *   did (aiming at doors, [E]), so nothing else in the room has to know. The
 *   boom shortens so it never leaves the room: a round room makes that one
 *   check against the radius, the floor and the ceiling.
 * - RemoteAvatars: everyone else, the nearest 24 (8 on an older phone),
 *   smoothed between their updates.
 */
"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type MutableRefObject } from "react";
import * as THREE from "three";
import type { LiveClient, LiveSnapshot, RemotePeer } from "@/lib/museum/live/client";
import { LIVE_ROOM_NAME } from "@/lib/museum/live/config";
import type { AvatarLook } from "@/lib/museum/live/profile";
import { ANIM_IDLE, ANIM_JUMP, ANIM_WALK, type Cm3 } from "@/lib/museum/live/protocol";
import { ROOM, type RoomSize } from "@/lib/museum/layout";
import { AVATAR_HEIGHT, MuseumAvatar, type AvatarMotion } from "./MuseumAvatar";
import { NameTag } from "./NameTag";
import { renderCameraRef } from "../hud/renderCamera";


const TAG_RANGE = 20;
const BUBBLE_RANGE = 15;
const CULL_EVERY = 0.5;
const BOOM = 3.1;
const BOOM_LIFT = 0.35;
const RAD = 180 / Math.PI;

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function noopSubscribe() {
  return () => {};
}

function noSnapshot(): LiveSnapshot | null {
  return null;
}

// ── The visitor themself ───────────────────────────────────────────────────

function SelfTracker({ client, motion }: { client: LiveClient | null; motion: MutableRefObject<AvatarMotion> }) {
  const camera = useThree((state) => state.camera);
  const prev = useRef<{ x: number; z: number } | null>(null);
  const dir = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const dt = Math.max(delta, 1 / 240);
    const { x, z } = camera.position;
    const m = motion.current;
    const last = prev.current;
    let step = 0;
    if (last) {
      const dx = x - last.x;
      const dz = z - last.z;
      step = Math.hypot(dx, dz);
      // A jump across the room (a page restored from memory) isn't a stride.
      if (step > 2) step = 0;
      // The body turns toward where it walks.
      else if (step > 0.004) m.yaw += angleDiff(m.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 12);
      last.x = x;
      last.z = z;
    } else {
      prev.current = { x, z };
      camera.getWorldDirection(dir);
      m.yaw = Math.atan2(-dir.x, -dir.z);
    }
    m.speed += (step / dt - m.speed) * Math.min(1, dt * 10);
    // The floor is flat: the feet are only off it mid-jump (PlayerRig lifts the camera).
    const feet = Math.max(0, camera.position.y - ROOM.eyeHeight);
    m.x = x;
    m.y = feet;
    m.z = z;
    m.anim = feet > 0.08 ? ANIM_JUMP : m.speed > 0.4 ? ANIM_WALK : ANIM_IDLE;

    if (client) {
      const p: Cm3 = [Math.round(x * 100), Math.round(feet * 100), Math.round(z * 100)];
      client.reportSelf({ r: 0, rn: LIVE_ROOM_NAME, p, y: Math.round(m.yaw * RAD), a: m.anim });
    }
  });
  return null;
}

/** How far the camera may sit behind `from` along `back` before it would leave the room (wall, floor, ceiling). */
export function boomLength(size: Pick<RoomSize, "radius" | "height">, from: THREE.Vector3, back: THREE.Vector3, wanted: number): number {
  const point = new THREE.Vector3();
  let good = 0;
  for (let t = 0.1; t <= wanted + 1e-6; t += 0.1) {
    point.copy(from).addScaledVector(back, t);
    if (Math.hypot(point.x, point.z) > size.radius - 0.35) break;
    if (point.y < 0.25 || point.y > size.height - 0.2) break;
    good = t;
  }
  return Math.max(0, good - 0.1);
}

function ThirdPersonCamera({ size, boomRef }: { size: RoomSize; boomRef: MutableRefObject<number> }) {
  const view = useMemo(() => new THREE.PerspectiveCamera(70, 1, 0.05, 100), []);
  const eyePos = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const back = useMemo(() => new THREE.Vector3(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);

  // A saved photo and a 360° photo are taken from this camera while it draws.
  useEffect(() => {
    renderCameraRef.current = view;
    return () => {
      if (renderCameraRef.current === view) renderCameraRef.current = null;
    };
  }, [view]);

  // Priority 1: this runs after everything else each frame, and R3F stops
  // drawing on its own while a callback with a priority exists. This draws.
  useFrame((state, delta) => {
    const eye = state.camera as THREE.PerspectiveCamera;
    eye.updateMatrixWorld();
    eye.getWorldPosition(eyePos);
    eye.getWorldDirection(dir);
    eye.getWorldQuaternion(quat);
    view.fov = eye.fov;
    view.aspect = eye.aspect;
    view.far = eye.far;
    view.updateProjectionMatrix();
    eyePos.y += BOOM_LIFT;
    back.copy(dir).multiplyScalar(-1);
    const allowed = boomLength(size, eyePos, back, BOOM);
    // In at once (never through a wall), back out gently.
    boomRef.current = allowed < boomRef.current ? allowed : boomRef.current + (allowed - boomRef.current) * Math.min(1, delta * 4);
    view.position.copy(eyePos).addScaledVector(back, boomRef.current);
    view.quaternion.copy(quat);
    view.updateMatrixWorld();
    state.gl.render(state.scene, view);
  }, 1);
  return null;
}

/** The visitor's own latest line, for 6 seconds, as a bubble over their own head (third person). */
function useOwnBubble(client: LiveClient | null): string | null {
  const snapshot = useSyncExternalStore(client ? client.subscribe : noopSubscribe, client ? client.getSnapshot : noSnapshot, noSnapshot);
  const [now, setNow] = useState(() => Date.now());
  const mine = snapshot?.you ? [...snapshot.chat].reverse().find((line) => line.id === snapshot.you) : undefined;
  const until = mine ? mine.at + 6000 : 0;
  useEffect(() => {
    if (!until) return;
    const left = until - Date.now();
    if (left <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), left + 50);
    return () => window.clearTimeout(timer);
  }, [until]);
  return mine && snapshot?.flags.bubbles && until > now ? mine.text : null;
}

/** A name tag (and bubble) that follows a moving character without turning with its body. */
function FollowTag({ motion, name, color, bubble }: { motion: MutableRefObject<AvatarMotion>; name: string; color: string; bubble: string | null }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const m = motion.current;
    group.current?.position.set(m.x, m.y, m.z);
  });
  return (
    <group ref={group}>
      <NameTag name={name} color={color} height={AVATAR_HEIGHT + 0.22} bubble={bubble} />
    </group>
  );
}

function SelfAvatar({ look, motion, boomRef, client }: { look: AvatarLook; motion: MutableRefObject<AvatarMotion>; boomRef: MutableRefObject<number>; client: LiveClient | null }) {
  const group = useRef<THREE.Group>(null);
  // Hidden while the camera is squeezed into the head (backed against the wall).
  useFrame(() => {
    if (group.current) group.current.visible = boomRef.current > 0.75;
  });
  const bubble = useOwnBubble(client);
  return (
    <group ref={group}>
      <MuseumAvatar look={look} motion={motion} />
      {bubble ? <FollowTag motion={motion} name="" color="#ffffff" bubble={bubble} /> : null}
    </group>
  );
}

// ── Everyone else ───────────────────────────────────────────────────────────

function RemoteAvatar({ peer, look, name, motion, me }: { peer: RemotePeer; look: AvatarLook; name: string; motion: MutableRefObject<AvatarMotion>; me: MutableRefObject<AvatarMotion> }) {
  const [tag, setTag] = useState(true);
  const [bubble, setBubble] = useState<string | null>(null);
  const tick = useRef(0);
  useFrame((_, delta) => {
    tick.current += delta;
    if (tick.current < 0.25) return;
    tick.current = 0;
    const m = motion.current;
    const distance = Math.hypot(m.x - me.current.x, m.z - me.current.z);
    const showTag = distance < TAG_RANGE;
    if (showTag !== tag) setTag(showTag);
    const text = peer.bubble && peer.bubble.until > Date.now() && distance < BUBBLE_RANGE ? peer.bubble.text : null;
    if (text !== bubble) setBubble(text);
  });
  return (
    <>
      <MuseumAvatar look={look} motion={motion} />
      {tag || bubble ? <FollowTag motion={motion} name={tag ? name : ""} color={look.tag} bubble={bubble} /> : null}
    </>
  );
}

function RemoteAvatars({ client, me, limit }: { client: LiveClient; me: MutableRefObject<AvatarMotion>; limit: number }) {
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const motions = useRef(new Map<string, MutableRefObject<AvatarMotion>>());
  const [shown, setShown] = useState<string[]>([]);
  const cull = useRef(CULL_EVERY);

  // Forget the motion of anyone who left.
  useEffect(() => {
    for (const id of motions.current.keys()) if (!client.peers.has(id)) motions.current.delete(id);
  }, [client, snapshot.rosterVersion]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const k = 1 - Math.exp(-dt * 10);
    for (const peer of client.peers.values()) {
      let ref = motions.current.get(peer.id);
      if (!ref) {
        ref = { current: { x: peer.target.x, y: peer.target.y, z: peer.target.z, yaw: peer.target.yaw, speed: 0, anim: peer.anim } };
        motions.current.set(peer.id, ref);
      }
      const m = ref.current;
      const t = peer.target;
      const dx = t.x - m.x;
      const dy = t.y - m.y;
      const dz = t.z - m.z;
      const gap = Math.hypot(dx, dz);
      if (gap > 6) {
        // Too far to glide (they reconnected somewhere else): appear there.
        m.x = t.x;
        m.y = t.y;
        m.z = t.z;
        m.speed = 0;
      } else {
        m.x += dx * k;
        m.y += dy * k;
        m.z += dz * k;
        m.speed += (Math.min(6, (gap * k) / Math.max(dt, 1 / 240)) - m.speed) * Math.min(1, dt * 8);
      }
      m.yaw += angleDiff(m.yaw, t.yaw) * k;
      m.anim = peer.anim;
      peer.view.x = m.x;
      peer.view.y = m.y;
      peer.view.z = m.z;
      peer.view.yaw = m.yaw;
      peer.view.speed = m.speed;
      peer.view.ready = true;
    }

    cull.current += delta;
    if (cull.current < CULL_EVERY) return;
    cull.current = 0;
    const near: Array<[string, number]> = [];
    for (const peer of client.peers.values()) {
      const m = motions.current.get(peer.id)?.current;
      if (m) near.push([peer.id, Math.hypot(m.x - me.current.x, m.z - me.current.z)]);
    }
    near.sort((a, b) => a[1] - b[1]);
    const next = near
      .slice(0, limit)
      .map(([id]) => id)
      .sort();
    if (next.join() !== shown.join()) setShown(next);
  });

  return (
    <>
      {shown.map((id) => {
        const peer = client.peers.get(id);
        const motion = motions.current.get(id);
        if (!peer || !motion) return null;
        // The look and name as props: a change re-renders this one avatar in place.
        return <RemoteAvatar key={id} peer={peer} look={peer.look} name={peer.name} motion={motion} me={me} />;
      })}
    </>
  );
}

// ── The layer ───────────────────────────────────────────────────────────────

export default function LiveLayer({
  client,
  size,
  thirdPerson,
  look,
  lowEnd,
}: {
  client: LiveClient | null;
  size: RoomSize;
  /** Third person right now (not while a door is opening). */
  thirdPerson: boolean;
  look: AvatarLook;
  lowEnd: boolean;
}) {
  const motion = useRef<AvatarMotion>({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, anim: ANIM_IDLE });
  const boomRef = useRef(BOOM);
  return (
    <>
      <SelfTracker client={client} motion={motion} />
      {thirdPerson ? (
        <>
          <ThirdPersonCamera size={size} boomRef={boomRef} />
          <SelfAvatar look={look} motion={motion} boomRef={boomRef} client={client} />
        </>
      ) : null}
      {client ? <RemoteAvatars client={client} me={motion} limit={lowEnd ? 8 : 24} /> : null}
    </>
  );
}
