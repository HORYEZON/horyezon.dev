/**
 * components/museum/MuseumStage.tsx — the frame the Museum Room lives in.
 *
 * Before entering it shows a drawn preview and an "Enter the room" button.
 * The 3D scene (three.js, ~250 KB) is downloaded only when that button is
 * pressed, so /museum loads as fast as any other page (Lighthouse rule:
 * heavy client code loads on interaction).
 *
 * Without WebGL (old devices, some locked-down browsers) the button is
 * replaced by a note pointing to the 2D doors below, which are always there.
 *
 * Landscape mode (v1.2, the owner's ask for phones): "Enter in landscape"
 * here, and a Landscape button inside the room. It first tries a real
 * rotation (full screen + the Screen Orientation lock, which Android's
 * browsers allow); where that isn't possible (iPhones) the frame covers the
 * screen and, while the phone is upright, is turned 90° with CSS. See
 * lib/museum/landscape.ts for both, and why.
 */
"use client";

import { ArrowDown, DoorOpen, RotateCw } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import type { LogoStyle } from "@/lib/brand";
import type { Door } from "@/lib/museum/doors";
import { forcedLandscapeStyle, lockLandscape, unlockLandscape, type LandscapeMode, type Viewport } from "@/lib/museum/landscape";
import type { LivePublicConfig } from "@/lib/museum/live/config";
import type { MuseumSettings } from "@/lib/museum/settings";
import type { MuseumProfile } from "./hud/SocialDrawer";
import { cn } from "@/lib/utils";

const MuseumScene = dynamic(() => import("./MuseumScene"), {
  ssr: false,
  loading: () => <p className="absolute inset-0 grid place-items-center font-mono text-xs text-white/60">Opening the room…</p>,
});

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** The preview: the doors standing in a curve under the ring. Decorative. */
function Preview({ doors }: { doors: Door[] }) {
  const count = Math.max(doors.length, 1);
  return (
    <svg viewBox="0 0 800 450" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="room-glow" cx="50%" cy="10%" r="75%">
          <stop offset="0%" stopColor="#7AD6FA" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#040205" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="800" height="450" fill="#040205" />
      <rect width="800" height="450" fill="url(#room-glow)" />
      {/* floor ellipse */}
      <ellipse cx="400" cy="390" rx="380" ry="70" fill="none" stroke="rgba(255,255,255,0.08)" />
      <ellipse cx="400" cy="390" rx="120" ry="22" fill="none" stroke="#7AD6FA" strokeOpacity="0.4" />
      {doors.map((door, i) => {
        // Spread the doors along an arc; the middle ones nearer and larger.
        const t = count === 1 ? 0.5 : i / (count - 1);
        const x = 140 + t * 520;
        const depth = 1 - Math.abs(t - 0.5) * 0.8;
        const w = 46 * depth + 18;
        const h = w * 1.9;
        const y = 330 - h - depth * 20;
        return (
          <g key={door.slug}>
            <rect x={x - w / 2 - 4} y={y - 4} width={w + 8} height={h + 4} fill="#17161d" />
            <rect x={x - w / 2} y={y} width={w} height={h} fill={door.comingSoon ? "#1d1c23" : door.accentColor} opacity={door.comingSoon ? 1 : 0.85} />
            <rect x={x - w / 2} y={y} width={w * 0.62} height={h} fill="#141319" />
            <rect x={x - w / 2 - 4} y={y - 4} width={w + 8} height={h + 4} fill="none" stroke={door.accentColor} strokeOpacity="0.8" strokeWidth="1.5" />
          </g>
        );
      })}
    </svg>
  );
}

/** The screen's size in pixels and whether the phone is upright, kept current while `active`. */
function useViewport(active: boolean): { viewport: Viewport; portrait: boolean } {
  const [state, setState] = useState<{ viewport: Viewport; portrait: boolean }>({ viewport: { w: 0, h: 0 }, portrait: true });
  useEffect(() => {
    if (!active) return;
    // Measured pixels, not 100vh/100vw: on phones those units count the
    // browser's bars as they'd be when hidden, and the turned box came out
    // too big (kalamari.arts found this the hard way).
    const measure = () =>
      setState({ viewport: { w: window.innerWidth, h: window.innerHeight }, portrait: window.matchMedia("(orientation: portrait)").matches });
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
    };
  }, [active]);
  return state;
}

export function MuseumStage({ doors, logo, live, museum, profile }: { doors: Door[]; logo: LogoStyle; live: LivePublicConfig; museum: MuseumSettings; profile: MuseumProfile }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [startDoor, setStartDoor] = useState<string | null>(null);
  const [landscape, setLandscape] = useState<LandscapeMode>("off");

  const forced = landscape === "css";
  const { viewport, portrait } = useViewport(forced);
  const measured = viewport.w > 0 && viewport.h > 0;
  const rotated = forced && measured && portrait;
  // The frame covers the page in CSS landscape mode: the page behind mustn't scroll (house rule).
  useLockBodyScroll(forced);

  useEffect(() => {
    setWebgl(hasWebGL());
    // /museum?door=<slug> (from a case study): start facing that door.
    setStartDoor(new URLSearchParams(window.location.search).get("door"));
  }, []);

  // Leaving full screen (the phone's back gesture) also ends a real lock.
  useEffect(() => {
    if (landscape !== "locked") return;
    const onFullscreen = () => {
      if (!document.fullscreenElement) setLandscape("off");
    };
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => document.removeEventListener("fullscreenchange", onFullscreen);
  }, [landscape]);

  async function startLandscape() {
    setLandscape((await lockLandscape(stageRef.current)) ? "locked" : "css");
  }

  function stopLandscape() {
    if (landscape === "locked") unlockLandscape();
    setLandscape("off");
  }

  function enter(inLandscape = false) {
    setEntered(true);
    if (inLandscape) {
      void startLandscape();
      return;
    }
    // On a phone, the room is best full screen (ignored where unsupported).
    if (window.matchMedia("(pointer: coarse)").matches) void stageRef.current?.requestFullscreen?.().catch(() => {});
  }

  function leave() {
    stopLandscape();
    setEntered(false);
  }

  return (
    <div
      ref={stageRef}
      role="region"
      aria-label="The Museum Room in 3D"
      className={cn(
        "relative w-full overflow-hidden bg-[#040205]",
        forced && measured ? "border-0" : "aspect-[4/5] rounded-2xl border border-line-strong sm:aspect-[16/9]"
      )}
      style={forced && measured ? forcedLandscapeStyle(viewport, portrait) : undefined}
    >
      {entered ? (
        <MuseumScene
          doors={doors}
          logo={logo}
          initialSlug={startDoor}
          onExit={leave}
          stageRef={stageRef}
          live={live}
          museum={museum}
          profile={profile}
          landscape={{ mode: landscape, rotated, onToggle: () => (landscape === "off" ? void startLandscape() : stopLandscape()) }}
        />
      ) : (
        <>
          <Preview doors={doors} />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-gradient-to-t from-black/70 via-black/20 to-transparent px-6 text-center text-white">
            <Logo size={44} place="museum" className="dark" />
            <div>
              <p className="text-2xl font-semibold tracking-tight sm:text-3xl">Walk in. Every door is a product.</p>
              <p className="mt-2 text-sm text-white/70">
                {doors.length} doors{startDoor ? " · you'll start facing the one you came for" : ""}
                {live.enabled ? " · meet other visitors inside" : ""}
              </p>
            </div>
            {webgl === false ? (
              <p className="max-w-sm rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm">This browser can&apos;t draw the 3D room. The doors are just below.</p>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => enter()}
                  disabled={webgl === null}
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 font-semibold text-black shadow-xl transition-transform hover:scale-[1.02] disabled:opacity-60"
                >
                  <DoorOpen size={18} /> Enter the room
                </button>
                {/* Phones only, by CSS rather than after hydration: drawn in the
                    first paint, so the buttons above never shift (CLS 0). */}
                <button
                  type="button"
                  onClick={() => enter(true)}
                  disabled={webgl === null}
                  className="hidden h-12 items-center gap-2 rounded-xl border border-white/30 bg-black/40 px-5 font-medium text-white backdrop-blur disabled:opacity-60 [@media(pointer:coarse)]:inline-flex"
                >
                  <RotateCw size={17} /> Enter in landscape
                </button>
              </div>
            )}
            <p className="font-mono text-[11px] text-white/60">
              <span className="hidden sm:inline">W A S D + mouse · E opens a door</span>
              <span className="sm:hidden">Joystick to walk · drag to look</span>
              {" · "}
              <a href="#doors" className="underline-offset-2 hover:underline">
                prefer a list <ArrowDown size={11} className="inline" />
              </a>
            </p>
          </div>
        </>
      )}
    </div>
  );
}
