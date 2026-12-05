/**
 * components/museum/hud/ToolsMenu.tsx — the Museum Room's tools in one menu
 * in the top bar (v1.3): Filter Vision, Light / Dim / Dark, Save photo,
 * 360° photo, the gyroscope (phones) and the key guide (computers).
 *
 * kalamari.arts keeps these as separate pills, with a "View" dropdown on
 * phones because a phone's bar can't fit them all; here they live in one
 * menu everywhere, and the keys (Q, L, R, H) reach them directly on a
 * computer. Each item shows only when its tool is on in Admin → Museum Room.
 */
"use client";

import { Camera, Compass, Globe2, Keyboard, Palette, SlidersHorizontal, SunMoon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LIGHT_MODE_LABELS, type LightMode, type MuseumTool } from "@/lib/museum/settings";
import { cn } from "@/lib/utils";

type Props = {
  tools: Record<MuseumTool, boolean>;
  isTouch: boolean;
  filterLabel: string | null;
  hasFilters: boolean;
  onCycleFilter: () => void;
  light: LightMode;
  onCycleLight: () => void;
  onPhoto: () => void;
  on360: () => void;
  busy360: boolean;
  gyro: boolean;
  onToggleGyro: () => void;
  onKeys: () => void;
};

const ITEM = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/10 disabled:opacity-50";

export function ToolsMenu(props: Props) {
  const { tools, isTouch } = props;
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const any = (tools.filters && props.hasFilters) || tools.lightModes || tools.screenshot || tools.share360 || (isTouch && tools.gyroscope) || !isTouch;
  if (!any) return null;
  const run = (action: () => void, close = true) => () => {
    action();
    if (close) setOpen(false);
  };

  return (
    <div className="relative" ref={menu}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Tools"
        title="Tools"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm backdrop-blur",
          open ? "border-white/40 bg-white/15 text-white" : "border-white/15 bg-black/40 text-white/80 hover:text-white"
        )}
      >
        <SlidersHorizontal size={15} aria-hidden="true" />
        <span className="hidden sm:inline">Tools</span>
      </button>
      {open ? (
        <div role="menu" aria-label="Tools" className="absolute right-0 top-full z-40 mt-2 w-64 max-w-[80vw] space-y-1 rounded-2xl border border-white/10 bg-black/85 p-2 text-white shadow-2xl backdrop-blur-md">
          {tools.filters && props.hasFilters ? (
            <button type="button" role="menuitem" onClick={run(props.onCycleFilter, false)} className={ITEM}>
              <Palette size={15} className="text-white/70" aria-hidden="true" />
              Filter Vision{isTouch ? "" : " [Q]"}
              <span className="ml-auto truncate text-xs text-white/60">{props.filterLabel ?? "Normal"}</span>
            </button>
          ) : null}
          {tools.lightModes ? (
            <button type="button" role="menuitem" onClick={run(props.onCycleLight, false)} className={ITEM}>
              <SunMoon size={15} className="text-white/70" aria-hidden="true" />
              Light{isTouch ? "" : " [L]"}
              <span className="ml-auto text-xs text-white/60">{LIGHT_MODE_LABELS[props.light]}</span>
            </button>
          ) : null}
          {tools.screenshot ? (
            <button type="button" role="menuitem" onClick={run(props.onPhoto)} className={ITEM}>
              <Camera size={15} className="text-white/70" aria-hidden="true" />
              Save photo{isTouch ? "" : " [R]"}
            </button>
          ) : null}
          {tools.share360 ? (
            <button type="button" role="menuitem" onClick={run(props.on360)} disabled={props.busy360} className={ITEM}>
              <Globe2 size={15} className="text-white/70" aria-hidden="true" />
              {props.busy360 ? "Taking the 360° photo…" : "360° photo to share"}
            </button>
          ) : null}
          {isTouch && tools.gyroscope ? (
            <button type="button" role="menuitemcheckbox" aria-checked={props.gyro} onClick={run(props.onToggleGyro, false)} className={ITEM}>
              <Compass size={15} className="text-white/70" aria-hidden="true" />
              Tilt to look
              <span className={cn("ml-auto h-5 w-9 rounded-full p-0.5 transition-colors", props.gyro ? "bg-emerald-400" : "bg-white/20")}>
                <span className={cn("block size-4 rounded-full bg-white transition-transform", props.gyro && "translate-x-4")} />
              </span>
            </button>
          ) : null}
          {!isTouch ? (
            <button type="button" role="menuitem" onClick={run(props.onKeys)} className={ITEM}>
              <Keyboard size={15} className="text-white/70" aria-hidden="true" />
              All the keys [H]
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
