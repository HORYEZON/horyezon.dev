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
 * Visitor tools (v1.3, from kalamari.arts and scriptovernovel.music; each
 * switchable in Admin → Museum Room, `museum`): jump (Space, or a button on a
 * phone), Filter Vision (Q), Light / Dim / Dark (L), Save photo with the
 * watermark (R), a 360° photo to share, the minimap in the corner, the M map
 * of the other museums, tilt to look (phones), a gamepad, the right-hand look
 * joystick in landscape, and the key guide (H). The tools sit in one menu in
 * the top bar (components/museum/hud/ToolsMenu), the map beside it.
 *
 * The Scene editor (v1.5, Admin → Museum Room): doors arrive already
 * styled (lib/museum/scene.ts → styleDoors), and a locked one rattles and
 * shows its message instead of opening. The Calling Card hangs where the
 * editor put it and turns over as you walk up; E (or Open) at it, or the
 * card button in the links drawer, shows it up close to flip and download.
 * F (or the tab on the left edge) opens the links drawer: the social links,
 * email, calling card and About, from `profile` (Admin → Settings), as
 * kalamari.arts' About room does.
 *
 * The Entrance's foyer (components/entrance) is this same scene with one
 * door, a smaller room (`size`), `onEnter` instead of leaving the page, and
 * no `live`, `landscape` or `profile`.
 */
"use client";

import { Canvas } from "@react-three/fiber";
import { ArrowUpRight, Expand, Lock, LogOut, Map as MapIcon, RotateCw, Shrink } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Kbd } from "@/components/ui/Badge";
import type { LogoStyle } from "@/lib/brand";
import type { Door } from "@/lib/museum/doors";
import type { LandscapeMode } from "@/lib/museum/landscape";
import { MUSEUM_SIZE, ROOM, doorPlacement, yawToward, type RoomSize } from "@/lib/museum/layout";
import { CARD_WIDTH, cardAngle, cardPlacement } from "@/lib/museum/scene";
import { LIVE_ROOM_NAME, NO_LIVE, type LivePublicConfig } from "@/lib/museum/live/config";
import { DEFAULT_MUSEUM_SETTINGS, LIGHT_MODES, LIGHT_STORAGE_KEY, type LightMode, type MuseumSettings } from "@/lib/museum/settings";
import { VISION_FILTER_STORAGE_KEY, resolveVisionFilters, sanitizeVisionFilterConfig } from "@/lib/museum/visionFilters";
import type { Panorama360Result } from "@/lib/museum/panorama360";
import { cn } from "@/lib/utils";
import { CallingCard3D } from "./CallingCard3D";
import { Door3D, type DoorState } from "./Door3D";
import { CallingCardView } from "./hud/CallingCardView";
import { KeyGuide } from "./hud/KeyGuide";
import { MiniMapHud, MiniMapTracker, type MiniMapFrame } from "./hud/MiniMap";
import { MuseumMapModal } from "./hud/MuseumMapModal";
import { Room360Capture, type Share360Fn } from "./hud/Room360Capture";
import { ScreenshotCapture } from "./hud/ScreenshotCapture";
import { Share360Modal } from "./hud/Share360Modal";
import { SocialDrawer, hasProfileLinks, type MuseumProfile } from "./hud/SocialDrawer";
import { ToolsMenu } from "./hud/ToolsMenu";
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
  /** The visitor tools (Admin → Museum Room). Left out: none of them (the foyer). */
  museum?: MuseumSettings;
  /** The owner's links and Calling Card (Admin → Settings), for F and the wall. Left out: neither (the foyer). */
  profile?: MuseumProfile;
};

/** Nothing extra in the foyer: no tools, no minimap. */
const NO_TOOLS: MuseumSettings = {
  ...DEFAULT_MUSEUM_SETTINGS,
  tools: { map: false, filters: false, lightModes: false, screenshot: false, share360: false, jump: false, gyroscope: false, gamepad: false },
  minimap: { ...DEFAULT_MUSEUM_SETTINGS.minimap, enabled: false },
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
  museum = NO_TOOLS,
  profile,
}: MuseumSceneProps) {
  const tools = museum.tools;
  const keys = useRef(new Set<string>());
  const moveRef = useRef({ x: 0, y: 0 });
  const lookRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<number | null>(null);
  const jumpRef = useRef(false);
  const captureRef = useRef<(() => void) | null>(null);
  const shareRef = useRef<Share360Fn | null>(null);
  const minimapFrame = useRef<MiniMapFrame>({ x: 0, z: 0, yaw: 0, target: null });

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
  const [mapOpen, setMapOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [photo360, setPhoto360] = useState<Panorama360Result | null>(null);
  const [busy360, setBusy360] = useState(false);
  const [gyro, setGyro] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [light, setLight] = useState<LightMode>(museum.defaultLight);
  const [filterIndex, setFilterIndex] = useState(-1);
  const [linksOpen, setLinksOpen] = useState(false);
  const [cardViewOpen, setCardViewOpen] = useState(false);

  const live = useMuseumLive(liveConfig, ready);
  // Every panel but the links drawer (F opens and closes that one over the room).
  const otherPanelOpen = live.chatOpen || live.characterOpen || mapOpen || keysOpen || photo360 !== null || cardViewOpen;
  const panelOpen = otherPanelOpen || linksOpen;
  const links = hasProfileLinks(profile);

  // Filter Vision: the looks the admin left on, Normal plus each in turn.
  const filters = useMemo(() => (tools.filters ? resolveVisionFilters(sanitizeVisionFilterConfig(museum.filters)) : []), [tools.filters, museum.filters]);
  const filter = filterIndex >= 0 ? (filters[filterIndex] ?? null) : null;
  const filterCss = filter?.css || null;

  // The visitor's own light and filter, remembered on the device.
  useEffect(() => {
    try {
      const storedLight = window.localStorage.getItem(LIGHT_STORAGE_KEY) as LightMode | null;
      if (tools.lightModes && storedLight && LIGHT_MODES.includes(storedLight)) setLight(storedLight);
      const storedFilter = window.localStorage.getItem(VISION_FILTER_STORAGE_KEY);
      if (storedFilter) setFilterIndex(filters.findIndex((f) => f.id === storedFilter));
    } catch {
      // Storage blocked: the admin's defaults.
    }
  }, [tools.lightModes, filters]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const cycleFilter = useCallback(() => {
    if (filters.length === 0) return;
    setFilterIndex((current) => {
      const next = current + 1 >= filters.length ? -1 : current + 1;
      try {
        if (next < 0) window.localStorage.removeItem(VISION_FILTER_STORAGE_KEY);
        else window.localStorage.setItem(VISION_FILTER_STORAGE_KEY, filters[next].id);
      } catch {
        // Not remembered, still switched.
      }
      setNotice(next < 0 ? "Filter: Normal" : `Filter: ${filters[next].label}`);
      return next;
    });
  }, [filters]);

  const cycleLight = useCallback(() => {
    setLight((current) => {
      const next = LIGHT_MODES[(LIGHT_MODES.indexOf(current) + 1) % LIGHT_MODES.length];
      try {
        window.localStorage.setItem(LIGHT_STORAGE_KEY, next);
      } catch {
        // Not remembered, still switched.
      }
      return next;
    });
  }, []);

  const takePhoto = useCallback(() => captureRef.current?.(), []);

  const take360 = useCallback(async () => {
    if (!shareRef.current || busy360) return;
    setBusy360(true);
    document.exitPointerLock?.();
    try {
      const result = await shareRef.current();
      if (result) setPhoto360(result);
    } catch {
      setNotice("Couldn't take the 360° photo on this device.");
    } finally {
      setBusy360(false);
    }
  }, [busy360]);

  /** iOS asks for motion access, and only in answer to a tap: this runs from the switch itself. */
  const toggleGyro = useCallback(async () => {
    if (gyro) {
      setGyro(false);
      return;
    }
    const ask = (globalThis.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
    if (typeof ask === "function") {
      try {
        if ((await ask()) !== "granted") {
          setNotice("Motion access was turned down, so tilt to look stays off.");
          return;
        }
      } catch {
        setNotice("Motion access isn't available here.");
        return;
      }
    }
    setGyro(true);
  }, [gyro]);

  const placements = useMemo(() => doors.map((_, index) => doorPlacement(index, doors.length, size.radius - 0.1)), [doors, size.radius]);
  // The Calling Card (Scene editor): where it hangs, and a point on the floor
  // plan to aim at, which joins the doors' as the last one (index = doors.length).
  const callingCard = profile?.card && museum.callingCard.enabled ? profile.card : null;
  const cardSpot = useMemo(() => {
    const angle = cardAngle(museum.callingCard, placements.map((p) => p.angle));
    return { angle, ...cardPlacement(angle, museum.callingCard.height, CARD_WIDTH * museum.callingCard.scale, size.radius) };
  }, [museum.callingCard, placements, size.radius]);
  const floorPoints = useMemo(() => {
    const points = placements.map(({ x, z }) => ({ x, z }));
    return callingCard ? [...points, { x: cardSpot.x, z: cardSpot.z }] : points;
  }, [placements, callingCard, cardSpot]);
  const cardIndex = callingCard ? doors.length : -1;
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

  const onTarget = useCallback(
    (index: number | null) => {
      targetRef.current = index;
      // The minimap marks doors only.
      minimapFrame.current.target = index !== null && index < doors.length ? index : null;
      setTarget(index);
    },
    [doors.length]
  );

  const { setChatOpen, setCharacterOpen, toggleThirdPerson, chatOn } = live;

  /** Open the door being aimed at. */
  const act = useCallback(
    (newTab = false) => {
      const index = targetRef.current;
      if (index === null || entering !== null) return;
      if (index === cardIndex) {
        document.exitPointerLock?.();
        setCardViewOpen(true);
        return;
      }
      const door = doors[index];
      if (!door) return;
      // Locked in the Scene editor: it rattles and says why.
      if (door.locked) {
        setDoor(index, "rattle");
        setTimeout(() => setDoor(index, "closed"), 700);
        setNotice(`${door.name}: ${door.lockedMessage}`);
        return;
      }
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
    [doors, entering, onEnter, setChatOpen, setCharacterOpen, cardIndex]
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
      if (isTyping(event.target)) return;
      // F opens and closes the links drawer over the room; Esc closes it too.
      if (links && event.code === "KeyF" && !event.ctrlKey && !event.metaKey && !event.altKey && entering === null && !otherPanelOpen) {
        event.preventDefault();
        setLinksOpen((open) => !open);
        return;
      }
      if (linksOpen && event.code === "Escape") {
        setLinksOpen(false);
        return;
      }
      if (panelOpen) return;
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
      } else if (event.code === "Space" && tools.jump) {
        event.preventDefault(); // don't scroll the page
        jumpRef.current = true;
      } else if (event.ctrlKey || event.metaKey || event.altKey || entering !== null) {
        // Browser shortcuts (Ctrl+R, ⌘+M…) stay the browser's.
      } else if (event.code === "KeyQ" && tools.filters) {
        cycleFilter();
      } else if (event.code === "KeyL" && tools.lightModes) {
        cycleLight();
      } else if (event.code === "KeyR" && tools.screenshot) {
        takePhoto();
      } else if (event.code === "KeyM" && tools.map) {
        document.exitPointerLock?.();
        setMapOpen(true);
      } else if (event.code === "KeyH") {
        document.exitPointerLock?.();
        setKeysOpen(true);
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
  }, [act, panelOpen, otherPanelOpen, linksOpen, links, entering, toggleThirdPerson, chatOn, openChat, tools, cycleFilter, cycleLight, takePhoto]);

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

  const targetDoor = target !== null && target < doors.length ? doors[target] : null;
  const targetCard = target !== null && target === cardIndex;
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
        // Filter Vision is a CSS filter on the canvas: free for the scene, and a 2D canvas takes the same string for photos.
        style={filterCss ? { filter: filterCss } : undefined}
      >
        <Suspense fallback={null}>
          <Room doorAngles={placements.map((p) => p.angle)} logo={logo} size={size} light={light} />
          {doors.map((door, index) => (
            <Door3D
              key={door.slug}
              door={door}
              position={[placements[index].x, 0, placements[index].z]}
              rotationY={placements[index].rotationY}
              state={states[index]}
              targeted={target === index}
              lightWalls={light === "light"}
            />
          ))}
          {callingCard ? (
            <CallingCard3D
              front={callingCard.front}
              back={callingCard.back}
              angle={cardSpot.angle}
              height={museum.callingCard.height}
              scale={museum.callingCard.scale}
              wallRadius={size.radius}
              wallHeight={size.height}
              lightWalls={light === "light"}
            />
          ) : null}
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
          jumpRef={tools.jump ? jumpRef : undefined}
          gamepad={tools.gamepad}
          onPadActivate={() => act()}
        />
        {museum.minimap.enabled ? <MiniMapTracker frameRef={minimapFrame} /> : null}
        {tools.screenshot ? <ScreenshotCapture captureRef={captureRef} logo={logo} watermarkText={museum.watermarkText} filterCss={filterCss} onDone={setNotice} /> : null}
        {tools.share360 ? <Room360Capture shareRef={shareRef} lowEnd={lowEnd} filterCss={filterCss} /> : null}
        {live.on && live.profile ? (
          <Suspense fallback={null}>
            <LiveLayer client={live.client} size={size} thirdPerson={live.thirdPerson && entering === null} look={live.profile.look} lowEnd={lowEnd} />
          </Suspense>
        ) : null}
      </Canvas>

      {isTouch && quiet ? (
        <TouchControls
          moveRef={moveRef}
          lookRef={lookRef}
          jumpRef={tools.jump ? jumpRef : undefined}
          rotated={landscape?.rotated ?? false}
          landscape={Boolean(landscape && landscape.mode !== "off")}
          gyro={gyro}
          onNotice={setNotice}
        />
      ) : null}

      {/* The minimap: bottom-left on a computer; on a phone (smaller) top-right under the bar, clear of the joysticks. */}
      {museum.minimap.enabled && ready && entering === null ? (
        <div className={cn("absolute z-10", isTouch ? "right-3 top-14" : "bottom-4 left-4")}>
          <MiniMapHud frameRef={minimapFrame} room={{ radius: size.radius, doorAngles: placements.map((p) => p.angle) }} client={live.client} config={museum.minimap} compact={isTouch} />
        </div>
      ) : null}

      {/* What the tools just did ("Photo saved.", "Filter: Noir"…). */}
      {notice ? (
        <p role="status" className="pointer-events-none absolute inset-x-0 top-16 z-[36] mx-auto w-fit max-w-[80%] rounded-full border border-white/15 bg-black/70 px-4 py-1.5 text-center text-xs text-white backdrop-blur">
          {notice}
        </p>
      ) : null}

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
          {tools.map && entering === null ? (
            <button
              type="button"
              onClick={() => {
                document.exitPointerLock?.();
                setMapOpen(true);
              }}
              aria-label="Map of the other museums"
              title={isTouch ? "Map" : "Map [M]"}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-black/40 px-3 text-sm text-white/80 backdrop-blur hover:text-white"
            >
              <MapIcon size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Map</span>
            </button>
          ) : null}
          {entering === null ? (
            <ToolsMenu
              tools={tools}
              isTouch={isTouch}
              filterLabel={filter?.label ?? null}
              hasFilters={filters.length > 0}
              onCycleFilter={cycleFilter}
              light={light}
              onCycleLight={cycleLight}
              onPhoto={takePhoto}
              on360={() => void take360()}
              busy360={busy360}
              gyro={gyro}
              onToggleGyro={() => void toggleGyro()}
              onKeys={() => setKeysOpen(true)}
            />
          ) : null}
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

      {/* The links drawer (F, or the tab on the left edge) */}
      {links && ready && entering === null ? (
        <SocialDrawer
          profile={profile}
          open={linksOpen}
          onOpenChange={setLinksOpen}
          onCard={() => {
            setLinksOpen(false);
            setCardViewOpen(true);
          }}
          isTouch={isTouch}
          landscape={Boolean(landscape && landscape.mode !== "off")}
          // A computer: the minimap's card (its height, label and padding, 1 rem up) when it's on.
          // A phone: the move joystick in that corner (the minimap is top-right there).
          clearBottom={isTouch ? 152 : museum.minimap.enabled ? museum.minimap.height + 72 : 24}
        />
      ) : null}

      {/* What E / Open will do at the Calling Card */}
      {targetCard && quiet ? (
        <div className={cn("pointer-events-none absolute inset-x-0 flex justify-center px-4", isTouch ? "bottom-28" : "bottom-10")}>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 text-sm text-white backdrop-blur">
            {!isTouch ? <Kbd className="border-white/30 bg-white/10 text-white">E</Kbd> : null}
            <span>
              Look at the <strong className="font-semibold">calling card</strong>
            </span>
          </div>
        </div>
      ) : null}

      {/* What E / Open will do */}
      {targetDoor && quiet ? (
        // On a phone it sits above the Open button, between the joystick and the jump button.
        <div className={cn("pointer-events-none absolute inset-x-0 flex justify-center px-4", isTouch ? "bottom-28" : "bottom-10")}>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 text-sm text-white backdrop-blur">
            {!isTouch ? <Kbd className="border-white/30 bg-white/10 text-white">E</Kbd> : null}
            {targetDoor.locked ? (
              <span>
                <Lock size={13} className="mr-1 inline" /> {targetDoor.name}: {targetDoor.lockedMessage}
              </span>
            ) : targetDoor.comingSoon ? (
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

      {/* Phone: the Open button, bottom centre (the corners hold the joystick and the jump button) */}
      {isTouch && (targetDoor || targetCard) && quiet ? (
        <button type="button" onClick={() => act()} className="absolute bottom-8 left-1/2 inline-flex h-14 -translate-x-1/2 items-center gap-2 rounded-full bg-white px-6 font-semibold text-black shadow-xl">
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
            {tools.jump ? <span><Kbd className="border-white/30 bg-white/10 text-white">Space</Kbd> jump</span> : null}
            {tools.map ? <span><Kbd className="border-white/30 bg-white/10 text-white">M</Kbd> map</span> : null}
            {links ? <span><Kbd className="border-white/30 bg-white/10 text-white">F</Kbd> links</span> : null}
            <span><Kbd className="border-white/30 bg-white/10 text-white">H</Kbd> all keys</span>
            <span><Kbd className="border-white/30 bg-white/10 text-white">Esc</Kbd> let go</span>
          </span>
        </button>
      ) : null}

      {/* The chat, and "My character" */}
      {live.client && live.chatOn && entering === null ? <ChatPanel client={live.client} open={live.chatOpen} onClose={() => setChatOpen(false)} roomName={LIVE_ROOM_NAME} /> : null}
      {live.profile ? (
        <CharacterPanel open={live.characterOpen} wide={wide} profile={live.profile} client={live.client} onChange={live.updateProfile} onClose={() => setCharacterOpen(false)} />
      ) : null}

      {/* The map, the key guide and a 360° photo */}
      {mapOpen ? <MuseumMapModal wide={wide} onClose={() => setMapOpen(false)} /> : null}
      {keysOpen ? <KeyGuide tools={tools} chat={live.chatOn} thirdPerson={live.config.thirdPerson} links={links} onClose={() => setKeysOpen(false)} /> : null}
      {cardViewOpen && profile?.card ? <CallingCardView profile={{ ...profile, card: profile.card }} onClose={() => setCardViewOpen(false)} /> : null}
      {photo360 ? <Share360Modal result={photo360} onClose={() => setPhoto360(null)} /> : null}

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
