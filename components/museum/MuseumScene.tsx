/**
 * components/museum/MuseumScene.tsx — the Museum Room itself (3D + its HUD).
 *
 * Loaded only after "Enter the room" (see MuseumStage), so three.js never
 * weighs on the page until someone asks for it.
 *
 * How entering a door works:
 *   aim at a door (PlayerRig reports it) → E, a click, or the Open button →
 *     a live product: the door swings open, you glide through, the view fades
 *       into the project's colour, then the browser goes to the product.
 *       Ctrl/⌘ opens it in a new tab instead, and keeps you in the room.
 *     not live yet: the door rattles and a card offers the case study.
 *
 * Desktop: click to look around (pointer lock), W A S D / arrows, Shift to
 * run, E to open, Esc to let go. Phone: joystick + drag, and an Open button.
 *
 * The Entrance's foyer (components/entrance) is this same scene with one
 * door, a smaller room (`size`), and `onEnter` instead of leaving the page.
 */
"use client";

import { Canvas } from "@react-three/fiber";
import { ArrowUpRight, Expand, Lock, LogOut, Shrink } from "lucide-react";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Kbd } from "@/components/ui/Badge";
import type { LogoStyle } from "@/lib/brand";
import type { Door } from "@/lib/museum/doors";
import { MUSEUM_SIZE, ROOM, doorPlacement, yawToward, type RoomSize } from "@/lib/museum/layout";
import { cn } from "@/lib/utils";
import { Door3D, type DoorState } from "./Door3D";
import { PlayerRig } from "./PlayerRig";
import { Room } from "./Room";
import { TouchControls } from "./TouchControls";

const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);

type MuseumSceneProps = {
  doors: Door[];
  /** Admin → Logo, for the ceiling ring. */
  logo: LogoStyle;
  /** Start facing this door (from /museum?door=<slug>). */
  initialSlug: string | null;
  onExit: () => void;
  /** The element to make full screen. */
  stageRef: React.RefObject<HTMLDivElement | null>;
  /** The room's size (the foyer is smaller than the Museum Room). */
  size?: RoomSize;
  /** Called once a door has opened and the view has faded, instead of going to its href. */
  onEnter?: (door: Door) => void;
  /** The top bar's label, and the leave button's. */
  label?: string;
  leaveLabel?: string;
};

export default function MuseumScene({ doors, logo, initialSlug, onExit, stageRef, size = MUSEUM_SIZE, onEnter, label, leaveLabel = "Leave" }: MuseumSceneProps) {
  const keys = useRef(new Set<string>());
  const moveRef = useRef({ x: 0, y: 0 });
  const lookRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetRef = useRef<number | null>(null);

  const [isTouch, setIsTouch] = useState(false);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [states, setStates] = useState<DoorState[]>(() => doors.map(() => "closed"));
  const [entering, setEntering] = useState<number | null>(null);
  const [fading, setFading] = useState(false);
  const [card, setCard] = useState<number | null>(null);

  const placements = useMemo(() => doors.map((_, index) => doorPlacement(index, doors.length, size.radius - 0.1)), [doors, size.radius]);
  const floorPoints = useMemo(() => placements.map(({ x, z }) => ({ x, z })), [placements]);
  const startIndex = Math.max(0, doors.findIndex((door) => door.slug === initialSlug));
  const initialYaw = yawToward(placements[startIndex]?.angle ?? 0);

  // Just inside the chosen doorway: where the autopilot walks to.
  const autopilot = useMemo(() => {
    if (entering === null) return null;
    const { x, z } = placements[entering];
    const scale = (size.radius - 0.15) / (size.radius - 0.1);
    return { x: x * scale, z: z * scale };
  }, [entering, placements, size.radius]);

  const setDoor = (index: number, state: DoorState) => setStates((current) => current.map((s, i) => (i === index ? state : s)));

  const onTarget = useCallback((index: number | null) => {
    targetRef.current = index;
    setTarget(index);
  }, []);

  /** Open the door being aimed at. */
  const act = useCallback(
    (newTab = false) => {
      const index = targetRef.current;
      if (index === null || entering !== null) return;
      const door = doors[index];
      if (door.comingSoon) {
        setDoor(index, "rattle");
        setTimeout(() => setDoor(index, "closed"), 700);
        document.exitPointerLock?.();
        setCard(index);
        return;
      }
      if (newTab && !onEnter) {
        window.open(door.href, "_blank", "noopener,noreferrer");
        return;
      }
      setEntering(index);
      setDoor(index, "open");
      setTimeout(() => setFading(true), 950);
      setTimeout(() => (onEnter ? onEnter(door) : window.location.assign(door.href)), 1550);
    },
    [doors, entering, onEnter]
  );

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches);
    const onLock = () => setLocked(document.pointerLockElement === canvasRef.current && canvasRef.current !== null);
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    // Coming back with the browser's Back button restores this page from
    // memory, mid-animation: put the room back the way it was.
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setEntering(null);
      setFading(false);
      setStates(doors.map(() => "closed"));
    };
    document.addEventListener("pointerlockchange", onLock);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("pointerlockchange", onLock);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [doors]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (MOVE_KEYS.has(event.code)) {
        keys.current.add(event.code);
        if (event.code.startsWith("Arrow")) event.preventDefault(); // don't scroll the page
      } else if (event.code === "KeyE" || event.code === "Enter") {
        act(event.ctrlKey || event.metaKey);
      } else if (event.code === "Escape") {
        setCard(null);
      }
    };
    const up = (event: KeyboardEvent) => keys.current.delete(event.code);
    const clear = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [act]);

  function lockPointer() {
    // Chrome refuses a re-lock for about a second after Esc; that's fine to ignore.
    const request = canvasRef.current?.requestPointerLock() as unknown as Promise<void> | undefined;
    request?.catch?.(() => {});
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current?.requestFullscreen?.().catch(() => {});
  }

  function exit() {
    document.exitPointerLock?.();
    if (document.fullscreenElement) void document.exitFullscreen();
    onExit();
  }

  const targetDoor = target !== null ? doors[target] : null;
  const enteringDoor = entering !== null ? doors[entering] : null;
  const cardDoor = card !== null ? doors[card] : null;

  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: 72, near: 0.05, far: 60, position: [0, ROOM.eyeHeight, 0] }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          canvasRef.current = gl.domElement;
          setReady(true);
        }}
        onClick={(event) => {
          if (isTouch) return;
          if (locked) act(event.ctrlKey || event.metaKey);
          else lockPointer();
        }}
        aria-label="The Museum Room"
      >
        <Suspense fallback={null}>
          <Room doorAngles={placements.map((p) => p.angle)} logo={logo} size={size} />
          {doors.map((door, index) => (
            <Door3D
              key={door.slug}
              door={door}
              position={[placements[index].x, 0, placements[index].z]}
              rotationY={placements[index].rotationY}
              state={states[index]}
              targeted={target === index}
            />
          ))}
        </Suspense>
        <PlayerRig doors={floorPoints} keys={keys} moveRef={moveRef} lookRef={lookRef} initialYaw={initialYaw} autopilot={autopilot} onTarget={onTarget} walkRadius={size.walkRadius} />
      </Canvas>

      {isTouch && entering === null && card === null ? <TouchControls moveRef={moveRef} lookRef={lookRef} /> : null}

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-3">
        <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80 backdrop-blur">
          {label ?? `Museum Room · ${doors.length} doors`}
        </span>
        <div className="pointer-events-auto flex gap-2">
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Leave full screen" : "Full screen"} className="inline-flex size-9 items-center justify-center rounded-lg border border-white/15 bg-black/40 text-white/80 backdrop-blur hover:text-white">
            {fullscreen ? <Shrink size={16} /> : <Expand size={16} />}
          </button>
          <button type="button" onClick={exit} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-black/40 px-3 text-sm text-white/80 backdrop-blur hover:text-white">
            <LogOut size={15} /> {leaveLabel}
          </button>
        </div>
      </div>

      {/* Crosshair (desktop, while looking around) */}
      {!isTouch && locked && entering === null ? (
        <div className="pointer-events-none absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow-[0_0_0_3px_rgba(0,0,0,0.35)]" />
      ) : null}

      {/* What E / Open will do */}
      {targetDoor && entering === null && card === null ? (
        // On a phone it sits above the joystick (which takes the bottom ~140px).
        <div className={cn("pointer-events-none absolute inset-x-0 flex justify-center px-4", isTouch ? "bottom-44" : "bottom-10")}>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 text-sm text-white backdrop-blur">
            {!isTouch ? <Kbd className="border-white/30 bg-white/10 text-white">E</Kbd> : null}
            {targetDoor.comingSoon ? (
              <span>
                <Lock size={13} className="mr-1 inline" /> {targetDoor.name}: coming soon
              </span>
            ) : (
              <span>
                Enter <strong className="font-semibold">{targetDoor.external ? new URL(targetDoor.href).host : targetDoor.name}</strong>
              </span>
            )}
          </div>
        </div>
      ) : null}

      {/* Phone: the Open button */}
      {isTouch && targetDoor && entering === null && card === null ? (
        <button
          type="button"
          onClick={() => act()}
          className="absolute bottom-8 right-6 inline-flex h-14 items-center gap-2 rounded-full bg-white px-6 font-semibold text-black shadow-xl"
        >
          Open <ArrowUpRight size={18} />
        </button>
      ) : null}

      {/* Desktop: click to start looking around */}
      {!isTouch && ready && !locked && entering === null && card === null ? (
        <button type="button" onClick={lockPointer} className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-black/45 text-white backdrop-blur-[2px]">
          <span className="text-xl font-semibold tracking-tight">Click to look around</span>
          <span className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-6 font-mono text-xs text-white/75">
            <span><Kbd className="border-white/30 bg-white/10 text-white">W A S D</Kbd> walk</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">mouse</Kbd> look</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">E</Kbd> open a door</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">Shift</Kbd> run</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">Esc</Kbd> let go</span>
          </span>
        </button>
      ) : null}

      {/* A door that isn't live yet */}
      {cardDoor ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-label={`${cardDoor.name}: coming soon`} className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0b0a0e] p-6 text-white">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">Coming soon</p>
            <h2 className="mt-2 text-xl font-semibold">{cardDoor.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">{cardDoor.tagline}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href={cardDoor.href} className="inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-medium text-black">
                Read the case study
              </Link>
              <button type="button" onClick={() => setCard(null)} className="inline-flex h-10 items-center rounded-lg border border-white/20 px-4 text-sm">
                Back to the room
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Loading, then the fade into the product's colour */}
      {!ready ? <div className="absolute inset-0 grid place-items-center font-mono text-xs text-white/60">Opening the room…</div> : null}
      <div
        className={cn("pointer-events-none absolute inset-0 transition-opacity duration-500", fading ? "opacity-100" : "opacity-0")}
        style={{ backgroundColor: enteringDoor?.accentColor ?? "#000" }}
      />
    </div>
  );
}
