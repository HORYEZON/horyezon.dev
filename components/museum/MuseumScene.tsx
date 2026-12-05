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
 * Multiplayer (v1.2, ported from kalamari.arts, components/museum/live/):
 * other visitors walk the room as characters with name tags; C switches to
 * third person, T opens the chat, and "My character" dresses your own. While
 * the chat or "My character" is open the keys type instead of walking, and
 * the pointer is let go. All of it follows `live` (Admin → Multiplayer).
 *
 * Landscape (v1.2, phones): MuseumStage owns it; this draws its button and
 * tells the joystick when the room is turned 90° with CSS.
 *
 * The Entrance's foyer (components/entrance) is this same scene with one
 * door, a smaller room (`size`), `onEnter` instead of leaving the page, and
 * no `live` or `landscape`.
 */
"use client";

import { Canvas } from "@react-three/fiber";
import { ArrowUpRight, Expand, Lock, LogOut, RotateCw, Shrink } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Kbd } from "@/components/ui/Badge";
import type { LogoStyle } from "@/lib/brand";
import type { Door } from "@/lib/museum/doors";
import type { LandscapeMode } from "@/lib/museum/landscape";
import { MUSEUM_SIZE, ROOM, doorPlacement, yawToward, type RoomSize } from "@/lib/museum/layout";
import { LIVE_ROOM_NAME, NO_LIVE, type LivePublicConfig } from "@/lib/museum/live/config";
import { cn } from "@/lib/utils";
import { Door3D, type DoorState } from "./Door3D";
import LiveHud from "./live/LiveHud";
import { useMuseumLive } from "./live/useMuseumLive";
import { PlayerRig } from "./PlayerRig";
import { Room } from "./Room";
import { TouchControls } from "./TouchControls";

// The characters (inside the canvas) and the panels download only when they're on.
const LiveLayer = lazy(() => import("./live/LiveLayer"));
const ChatPanel = dynamic(() => import("./live/ChatPanel"), { ssr: false });
const CharacterPanel = dynamic(() => import("./live/CharacterPanel"), { ssr: false });

const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);

/** Typing in a field (the chat, a name): keys are letters then, not moves. */
function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

/** An older phone draws fewer characters (8 instead of 24). */
function isLowEnd(): boolean {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (navigator.hardwareConcurrency || 8) <= 4 || (memory !== undefined && memory <= 4);
}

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
  /** Multiplayer's switches (Admin → Multiplayer). Left out: nothing live (the foyer). */
  live?: LivePublicConfig;
  /** Landscape mode on phones (MuseumStage owns it). Left out: no button (the foyer). */
  landscape?: { mode: LandscapeMode; rotated: boolean; onToggle: () => void };
};

export default function MuseumScene({
  doors,
  logo,
  initialSlug,
  onExit,
  stageRef,
  size = MUSEUM_SIZE,
  onEnter,
  label,
  leaveLabel = "Leave",
  live: liveConfig = NO_LIVE,
  landscape,
}: MuseumSceneProps) {
  const keys = useRef(new Set<string>());
  const moveRef = useRef({ x: 0, y: 0 });
  const lookRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<number | null>(null);

  const [isTouch, setIsTouch] = useState(false);
  const [lowEnd, setLowEnd] = useState(false);
  const [wide, setWide] = useState(true);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [states, setStates] = useState<DoorState[]>(() => doors.map(() => "closed"));
  const [entering, setEntering] = useState<number | null>(null);
  const [fading, setFading] = useState(false);
  const [card, setCard] = useState<number | null>(null);

  const live = useMuseumLive(liveConfig, ready);
  const panelOpen = live.chatOpen || live.characterOpen;

  const placements = useMemo(() => doors.map((_, index) => doorPlacement(index, doors.length, size.radius - 0.1)), [doors, size.radius]);
  const floorPoints = useMemo(() => placements.map(({ x, z }) => ({ x, z })), [placements]);
  const startIndex = Math.max(0, doors.findIndex((door) => door.slug === initialSlug));
  const initialYaw = yawToward(placements[startIndex]?.angle ?? 0);
  // With others in the room, everyone starting dead centre would stand inside
  // each other: each visitor starts at a random spot 0.6–1.5 m from it instead.
  const [spawn] = useState(() => {
    if (!liveConfig.enabled) return { x: 0, z: 0 };
    const angle = Math.random() * 2 * Math.PI;
    const distance = 0.6 + Math.random() * 0.9;
    return { x: distance * Math.sin(angle), z: distance * Math.cos(angle) };
  });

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

  const { setChatOpen, setCharacterOpen, toggleThirdPerson, chatOn } = live;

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
      setChatOpen(false);
      setCharacterOpen(false);
      setEntering(index);
      setDoor(index, "open");
      setTimeout(() => setFading(true), 950);
      setTimeout(() => (onEnter ? onEnter(door) : window.location.assign(door.href)), 1550);
    },
    [doors, entering, onEnter, setChatOpen, setCharacterOpen]
  );

  const openChat = useCallback(() => {
    live.client?.start();
    setChatOpen(true);
  }, [live.client, setChatOpen]);

  useEffect(() => {
    setIsTouch(window.matchMedia("(pointer: coarse)").matches);
    setLowEnd(isLowEnd());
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

  // The frame's shape (its own layout box, so a CSS turn doesn't fool it):
  // "My character" puts its preview beside the options when it's wide.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width > entry.contentRect.height));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // A panel takes the keys and the pointer: nothing keeps walking under it.
  useEffect(() => {
    if (!panelOpen) return;
    keys.current.clear();
    moveRef.current = { x: 0, y: 0 };
    document.exitPointerLock?.();
  }, [panelOpen]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isTyping(event.target) || panelOpen) return;
      if (MOVE_KEYS.has(event.code)) {
        keys.current.add(event.code);
        if (event.code.startsWith("Arrow")) event.preventDefault(); // don't scroll the page
      } else if (event.code === "KeyE" || event.code === "Enter") {
        act(event.ctrlKey || event.metaKey);
      } else if (event.code === "Escape") {
        setCard(null);
      } else if (event.code === "KeyC" && !event.ctrlKey && !event.metaKey && entering === null) {
        toggleThirdPerson();
      } else if (event.code === "KeyT" && chatOn && entering === null) {
        event.preventDefault(); // the T itself shouldn't land in the chat box
        openChat();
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
  }, [act, panelOpen, entering, toggleThirdPerson, chatOn, openChat]);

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
  const quiet = entering === null && card === null && !panelOpen;

  return (
    <div ref={rootRef} className="absolute inset-0">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: 72, near: 0.05, far: 60, position: [0, ROOM.eyeHeight, 0] }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        // The frame's own size, not its on-screen box: in landscape mode's CSS
        // turn the box is turned 90°, and the drawing must not be.
        resize={{ offsetSize: true }}
        onCreated={({ gl }) => {
          canvasRef.current = gl.domElement;
          setReady(true);
        }}
        onClick={(event) => {
          if (isTouch || panelOpen) return;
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
        <PlayerRig
          doors={floorPoints}
          keys={keys}
          moveRef={moveRef}
          lookRef={lookRef}
          initialYaw={initialYaw}
          initialPosition={spawn}
          autopilot={autopilot}
          onTarget={onTarget}
          walkRadius={size.walkRadius}
        />
        {live.on && live.profile ? (
          <Suspense fallback={null}>
            <LiveLayer client={live.client} size={size} thirdPerson={live.thirdPerson && entering === null} look={live.profile.look} lowEnd={lowEnd} />
          </Suspense>
        ) : null}
      </Canvas>

      {isTouch && quiet ? <TouchControls moveRef={moveRef} lookRef={lookRef} rotated={landscape?.rotated ?? false} /> : null}

      {/* Top bar. z-[35]: over "Click to look around" (or its buttons couldn't be
          clicked until the pointer was locked, and then not at all) and the
          chat (z-30); under "My character" and the coming-soon card (z-40). */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[35] flex items-start justify-between gap-2 p-3">
        <span
          className={cn(
            "max-w-[45%] truncate rounded-full border border-white/15 bg-black/40 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80 backdrop-blur",
            live.on && "hidden sm:inline-block"
          )}
        >
          {label ?? `Museum Room · ${doors.length} doors`}
        </span>
        <div className="pointer-events-auto ml-auto flex flex-wrap justify-end gap-2">
          {live.on && entering === null ? <LiveHud live={live} isTouch={isTouch} /> : null}
          {landscape && isTouch ? (
            <button
              type="button"
              onClick={landscape.onToggle}
              aria-pressed={landscape.mode !== "off"}
              aria-label={landscape.mode === "off" ? "Landscape mode" : "Leave landscape mode"}
              title="Landscape"
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm backdrop-blur",
                landscape.mode === "off" ? "border-white/15 bg-black/40 text-white/80 hover:text-white" : "border-white/40 bg-white/15 text-white"
              )}
            >
              <RotateCw size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Landscape</span>
            </button>
          ) : null}
          {landscape?.mode !== "css" ? (
            <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Leave full screen" : "Full screen"} className="inline-flex size-9 items-center justify-center rounded-lg border border-white/15 bg-black/40 text-white/80 backdrop-blur hover:text-white">
              {fullscreen ? <Shrink size={16} /> : <Expand size={16} />}
            </button>
          ) : null}
          <button type="button" onClick={exit} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-black/40 px-3 text-sm text-white/80 backdrop-blur hover:text-white">
            <LogOut size={15} /> {leaveLabel}
          </button>
        </div>
      </div>

      {/* Crosshair (desktop, while looking around, in first person) */}
      {!isTouch && locked && entering === null && !live.thirdPerson ? (
        <div className="pointer-events-none absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80 shadow-[0_0_0_3px_rgba(0,0,0,0.35)]" />
      ) : null}

      {/* What E / Open will do */}
      {targetDoor && quiet ? (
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
      {isTouch && targetDoor && quiet ? (
        <button type="button" onClick={() => act()} className="absolute bottom-8 right-6 inline-flex h-14 items-center gap-2 rounded-full bg-white px-6 font-semibold text-black shadow-xl">
          Open <ArrowUpRight size={18} />
        </button>
      ) : null}

      {/* Desktop: click to start looking around */}
      {!isTouch && ready && !locked && quiet ? (
        <button type="button" onClick={lockPointer} className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-black/45 text-white backdrop-blur-[2px]">
          <span className="text-xl font-semibold tracking-tight">Click to look around</span>
          <span className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-6 font-mono text-xs text-white/75">
            <span><Kbd className="border-white/30 bg-white/10 text-white">W A S D</Kbd> walk</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">mouse</Kbd> look</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">E</Kbd> open a door</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">Shift</Kbd> run</span>
            {live.config.thirdPerson ? <span><Kbd className="border-white/30 bg-white/10 text-white">C</Kbd> third person</span> : null}
            {live.chatOn ? <span><Kbd className="border-white/30 bg-white/10 text-white">T</Kbd> chat</span> : null}
            <span><Kbd className="border-white/30 bg-white/10 text-white">Esc</Kbd> let go</span>
          </span>
        </button>
      ) : null}

      {/* The chat, and "My character" */}
      {live.client && live.chatOn && entering === null ? <ChatPanel client={live.client} open={live.chatOpen} onClose={() => setChatOpen(false)} roomName={LIVE_ROOM_NAME} /> : null}
      {live.profile ? (
        <CharacterPanel open={live.characterOpen} wide={wide} profile={live.profile} client={live.client} onChange={live.updateProfile} onClose={() => setCharacterOpen(false)} />
      ) : null}

      {/* A door that isn't live yet */}
      {cardDoor ? (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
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
        className={cn("pointer-events-none absolute inset-0 z-50 transition-opacity duration-500", fading ? "opacity-100" : "opacity-0")}
        style={{ backgroundColor: enteringDoor?.accentColor ?? "#000" }}
      />
    </div>
  );
}
