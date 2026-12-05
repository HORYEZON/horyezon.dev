/**
 * components/museum/live/CharacterPanel.tsx — "My character": the visitor's
 * name and look, with a turning 3D preview.
 *
 * Ported from kalamari.arts (gallery/museum/components/live/CharacterPanel.tsx)
 * without framer-motion (this site has none) and in the Museum Room's own
 * look. There's no login: it's saved on this device the moment anything
 * changes (lib/museum/live/profileStorage.ts), and others in the room see the
 * change within a few seconds.
 *
 * It's drawn inside the Museum Room's frame, not over the whole page, so it
 * shows in full screen and turns with the room in landscape mode. `wide`
 * (the frame is wider than tall) puts the preview beside the options.
 */
"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Shuffle, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Group } from "three";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import type { LiveClient, LiveSnapshot } from "@/lib/museum/live/client";
import {
  BOTTOM_LABELS,
  BOTTOM_STYLES,
  CLOTH_COLORS,
  FACE_LABELS,
  FACES,
  HAIR_COLORS,
  HAIR_LABELS,
  HAIR_STYLES,
  HAT_LABELS,
  HATS,
  NAME_MAX,
  SKIN_TONES,
  TAG_COLORS,
  TOP_LABELS,
  TOP_STYLES,
  cleanName,
  randomLook,
  type AvatarLook,
} from "@/lib/museum/live/profile";
import type { StoredProfile } from "@/lib/museum/live/profileStorage";
import { cn } from "@/lib/utils";
import { MuseumAvatar, type AvatarMotion } from "./MuseumAvatar";
import { NameTag } from "./NameTag";

function Turntable({ look, name }: { look: AvatarLook; name: string }) {
  const group = useRef<Group>(null);
  const motionRef = useRef<AvatarMotion>({ x: 0, y: 0, z: 0, yaw: 0, speed: 0, anim: 0 });
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * 0.6;
  });
  return (
    <>
      <group ref={group}>
        <MuseumAvatar look={look} motion={motionRef} />
      </group>
      <NameTag name={name} color={look.tag} height={2.12} bubble={null} />
    </>
  );
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: readonly string[]; value: string; onChange: (color: string) => void }) {
  const custom = !colors.includes(value);
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      {colors.map((color, i) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          aria-label={`${label} ${i + 1}`}
          aria-pressed={value === color}
          className={cn("size-7 rounded-full border-2 transition-transform hover:scale-110", value === color ? "border-white" : "border-white/15")}
          style={{ background: color }}
        />
      ))}
      <label
        className={cn("relative size-7 cursor-pointer overflow-hidden rounded-full border-2", custom ? "border-white" : "border-white/15")}
        title="Any colour"
        style={{ background: custom ? value : "conic-gradient(#f44, #fd4, #4f8, #4cf, #a4f, #f44)" }}
      >
        <span className="sr-only">{label}: any colour</span>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

function Chips<T extends string>({ label, options, labels, value, onChange }: { label: string; options: readonly T[]; labels: Record<T, string>; value: T; onChange: (value: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={value === option}
          className={cn(
            "min-h-8 rounded-full border px-3 py-1.5 text-xs transition-colors",
            value === option ? "border-white bg-white text-black" : "border-white/15 text-white/80 hover:bg-white/10"
          )}
        >
          {labels[option]}
        </button>
      ))}
    </div>
  );
}

function Field({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">{title}</p>
      {children}
    </div>
  );
}

function noopSubscribe() {
  return () => {};
}
function noSnapshot(): LiveSnapshot | null {
  return null;
}

export default function CharacterPanel({
  open,
  wide,
  profile,
  client,
  onChange,
  onClose,
}: {
  open: boolean;
  /** The room's frame is wider than tall: preview beside the options. */
  wide: boolean;
  profile: StoredProfile;
  /** When connected: the name as others see it (blocked words as #s). */
  client: LiveClient | null;
  onChange: (profile: StoredProfile) => void;
  onClose: () => void;
}) {
  useLockBodyScroll(open);
  const snapshot = useSyncExternalStore(client ? client.subscribe : noopSubscribe, client ? client.getSnapshot : noSnapshot, noSnapshot);
  const shownName = snapshot?.status === "live" ? snapshot.myName : null;
  const [name, setName] = useState(profile.name);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (open) setName(profile.name);
    // Only when it opens: typing stays local until it's a valid name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const look = profile.look;
  const set = (patch: Partial<AvatarLook>) => onChange({ ...profile, look: { ...look, ...patch }, chosen: true });
  const typedName = cleanName(name);
  const previewName = typedName || profile.name || "You";

  function commitName(value: string) {
    setName(value);
    const clean = cleanName(value);
    if (clean !== profile.name && (clean || value.trim() === "")) onChange({ ...profile, name: clean, chosen: true });
  }

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="My character"
        className={cn("relative flex max-h-full w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#0b0a0e] text-white shadow-2xl", wide ? "flex-row" : "flex-col")}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2 top-2 z-10 inline-flex size-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80">
          <X size={16} />
        </button>

        <div className={cn("relative shrink-0 bg-gradient-to-b from-[#17202a] to-[#0b0a0e]", wide ? "w-[40%]" : "h-40 sm:h-52")}>
          <Canvas camera={{ position: [0, 1.2, -4.7], fov: 34 }} dpr={[1, 2]} onCreated={({ camera }) => camera.lookAt(0, 1.08, 0)} aria-label="Your character, turning">
            <ambientLight intensity={0.9} />
            <directionalLight position={[2, 4, -3]} intensity={1.6} />
            <directionalLight position={[-3, 2, 2]} intensity={0.5} />
            <Turntable look={look} name={previewName} />
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.9, 40]} />
              <meshStandardMaterial color="#1a2a33" roughness={0.9} />
            </mesh>
          </Canvas>
          <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[11px] text-white/60">Saved on this device. No account needed.</p>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">My character</h2>
            <p className="mt-1 text-xs text-white/60">Others in the Museum Room see you like this, with your name over your head.</p>
          </div>

          <Field title="Name">
            <input
              type="text"
              value={name}
              maxLength={NAME_MAX + 10}
              onChange={(e) => commitName(e.target.value)}
              placeholder="Your name (2–20 letters)"
              aria-label="Your name"
              autoComplete="off"
              className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-base text-white placeholder:text-white/40 focus:border-white/50 focus:outline-none sm:text-sm"
            />
            <p className="text-[11px] text-white/60">
              {name.trim() && !typedName
                ? "At least 2 letters."
                : shownName && typedName && shownName !== typedName && shownName.includes("#")
                  ? `Others see “${shownName}”: some words aren't allowed here.`
                  : "Leave it empty to be “Visitor” and a number."}
            </p>
            <Swatches label="Name tag colour" colors={TAG_COLORS} value={look.tag} onChange={(tag) => set({ tag })} />
          </Field>

          <Field title="Skin">
            <Swatches label="Skin tone" colors={SKIN_TONES} value={look.skin} onChange={(skin) => set({ skin })} />
          </Field>

          <Field title="Hair">
            <Chips label="Hair style" options={HAIR_STYLES} labels={HAIR_LABELS} value={look.hair} onChange={(hair) => set({ hair })} />
            {look.hair !== "none" ? <Swatches label="Hair colour" colors={HAIR_COLORS} value={look.hairColor} onChange={(hairColor) => set({ hairColor })} /> : null}
          </Field>

          <Field title="Face">
            <Chips label="Face" options={FACES} labels={FACE_LABELS} value={look.face} onChange={(face) => set({ face })} />
          </Field>

          <Field title="Top">
            <Chips label="Top style" options={TOP_STYLES} labels={TOP_LABELS} value={look.top} onChange={(top) => set({ top })} />
            <Swatches label="Top colour" colors={CLOTH_COLORS} value={look.topColor} onChange={(topColor) => set({ topColor })} />
          </Field>

          <Field title="Bottom">
            <Chips label="Bottom style" options={BOTTOM_STYLES} labels={BOTTOM_LABELS} value={look.bottom} onChange={(bottom) => set({ bottom })} />
            <Swatches label="Bottom colour" colors={CLOTH_COLORS} value={look.bottomColor} onChange={(bottomColor) => set({ bottomColor })} />
          </Field>

          <Field title="Shoes">
            <Swatches label="Shoe colour" colors={CLOTH_COLORS} value={look.shoes} onChange={(shoes) => set({ shoes })} />
          </Field>

          <Field title="Extra">
            <Chips label="Accessory" options={HATS} labels={HAT_LABELS} value={look.hat} onChange={(hat) => set({ hat })} />
          </Field>

          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => onChange({ ...profile, look: { ...randomLook(), tag: look.tag }, chosen: true })}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 px-4 text-xs text-white/85 hover:bg-white/10"
            >
              <Shuffle size={14} /> Surprise me
            </button>
            <button type="button" onClick={onClose} className="ml-auto inline-flex h-9 items-center rounded-full bg-white px-5 text-sm font-medium text-black hover:bg-white/85">
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
