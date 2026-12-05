/**
 * components/museum/hud/MuseumMapModal.tsx — the "M" map (v1.3): kalamari.arts'
 * and scriptovernovel.music's museums, every open room a link that lands the
 * visitor in it.
 *
 * kalamari's [M] map (MuseumMap.tsx) lists one museum's rooms and teleports
 * inside it; this one lists the other museums and takes the visitor there
 * (GET /api/museum/map, lib/museum/map.ts). Rooms are real links, so Ctrl/⌘
 * or a long press opens one in a new tab. The room-type icons and names are
 * kalamari's, plus scriptovernovel.music's Vinyl and Recording rooms.
 *
 * Drawn inside the room's frame, so it shows in full screen and turns with
 * landscape mode. M or Esc closes it.
 */
"use client";

import {
  ArrowUpRight,
  ArrowUpToLine,
  BookOpen,
  Brush,
  Disc3,
  Gamepad2,
  Image as ImageIcon,
  Landmark,
  Loader2,
  MapPin,
  Mic2,
  Palette,
  Shirt,
  ShoppingBag,
  Sparkles,
  SprayCan,
  StickyNote,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { cn } from "@/lib/utils";

type MapRoom = { id: string; name: string; roomType: string; floor: number; href: string };
type MapMuseum = { slug: string; name: string; accentColor: string; href: string; state: "open" | "closed" | "unreachable"; rooms: MapRoom[] };

const ROOM_TYPE_ICON: Record<string, LucideIcon> = {
  MAIN_HALL: Landmark,
  GALLERY: ImageIcon,
  SPECIAL_EXHIBITION: Sparkles,
  ABOUT: User,
  FREEDOM_WALL: StickyNote,
  STAIRS: ArrowUpToLine,
  SERVICES: ShoppingBag,
  STORIES: BookOpen,
  ARCADE: Gamepad2,
  COSPLAY: Shirt,
  CO_DRAWING: Brush,
  GRAFFITI: SprayCan,
  VINYL: Disc3,
  RECORDING: Mic2,
  COLORING_BOOK: Palette,
};

const ROOM_TYPE_LABEL: Record<string, string> = {
  MAIN_HALL: "Main Hall",
  GALLERY: "Gallery",
  SPECIAL_EXHIBITION: "Special Exhibition",
  ABOUT: "About",
  FREEDOM_WALL: "Freedom Wall",
  STAIRS: "Stairs",
  SERVICES: "Services",
  STORIES: "Tales",
  ARCADE: "Arcade",
  COSPLAY: "Cosplay",
  CO_DRAWING: "Co-Drawing",
  GRAFFITI: "Graffiti",
  VINYL: "Vinyl Room",
  RECORDING: "Recording Room",
  COLORING_BOOK: "Coloring Book",
};

const FLOOR_LABEL = ["Ground floor", "Second floor", "Third floor"];

function MuseumColumn({ museum }: { museum: MapMuseum }) {
  const rooms = museum.rooms.filter((room) => room.roomType !== "STAIRS");
  const floors = Array.from(new Set(rooms.map((room) => room.floor))).sort((a, b) => a - b);
  return (
    <section aria-label={museum.name} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <header className="flex items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: museum.accentColor }} aria-hidden="true" />
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold">{museum.name}</h3>
        <a href={museum.href} className="inline-flex items-center gap-1 text-xs text-white/70 hover:text-white">
          Front door <ArrowUpRight size={12} aria-hidden="true" />
        </a>
      </header>
      {museum.state !== "open" ? (
        <p className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-xs text-white/70">
          {museum.state === "closed" ? "This museum is closed right now." : "Can't reach this museum right now. Try its front door."}
        </p>
      ) : rooms.length === 0 ? (
        <p className="mt-3 text-xs text-white/60">No rooms are open right now.</p>
      ) : (
        floors.map((floor) => (
          <div key={floor} className="mt-3">
            {floors.length > 1 ? <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/60">{FLOOR_LABEL[floor] ?? `Floor ${floor + 1}`}</p> : null}
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {rooms
                .filter((room) => room.floor === floor)
                .map((room) => {
                  const Icon = ROOM_TYPE_ICON[room.roomType] ?? MapPin;
                  return (
                    <li key={room.id}>
                      <a
                        href={room.href}
                        title={room.name}
                        className="group flex min-h-11 items-center gap-2.5 rounded-lg border border-white/10 px-2.5 py-2 transition-colors hover:border-white/30 hover:bg-white/10"
                      >
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md" style={{ background: `${museum.accentColor}26`, color: museum.accentColor }}>
                          <Icon size={14} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{room.name}</span>
                          <span className="block truncate text-[11px] text-white/60">{ROOM_TYPE_LABEL[room.roomType] ?? "Room"}</span>
                        </span>
                        <ArrowUpRight size={13} className="shrink-0 text-white/40 group-hover:text-white" aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

export function MuseumMapModal({ onClose, wide }: { onClose: () => void; wide: boolean }) {
  useLockBodyScroll(true);
  const [museums, setMuseums] = useState<MapMuseum[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/museum/map")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: { museums: MapMuseum[] }) => !cancelled && setMuseums(data.museums))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.code === "KeyM") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Map of the museums" className="relative flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0a0e] text-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <header className="flex items-start gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">Map · M</p>
            <h2 className="mt-0.5 text-lg font-semibold">Walk into another museum</h2>
            <p className="mt-0.5 text-xs text-white/60">You&apos;re in horyezon.dev&apos;s Museum Room. Pick a room and you land right in it.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close the map" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
            <X size={16} />
          </button>
        </header>
        <div className={cn("min-h-0 flex-1 gap-3 overflow-y-auto p-3", wide ? "flex items-start" : "flex flex-col")}>
          {failed ? (
            <p className="p-4 text-sm text-white/70">The map couldn&apos;t load. Try again in a moment.</p>
          ) : museums === null ? (
            <p className="flex items-center gap-2 p-4 text-sm text-white/70">
              <Loader2 size={15} className="animate-spin" aria-hidden="true" /> Reading the museums…
            </p>
          ) : (
            museums.map((museum) => <MuseumColumn key={museum.slug} museum={museum} />)
          )}
        </div>
      </div>
    </div>
  );
}
