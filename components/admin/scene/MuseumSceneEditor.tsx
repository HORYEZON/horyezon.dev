/**
 * components/admin/scene/MuseumSceneEditor.tsx — Admin → Museum Room →
 * Scene editor (v1.5).
 *
 * The owner, 12/05/26: "create ka ng Musuem Editor Scene for this para yung
 * mga Door ng projects ko pwede ko i-customized yung colors, description …
 * pwede ko i-set as inactive or disabled … kapag nag click ako ng specific
 * door"; 12/06: the Calling Card in the room, "editable sa Museum Editor
 * Scene pwede resize etc.". The idea is kalamari.arts' Museum Editor (Admin →
 * Artworks → Museum Editor): the room itself on the left, click a thing to
 * select it, its settings on the right. This room is one round rotunda, so
 * there's far less of it: the doors and the card.
 *
 *   A door: its light colour (its own, or the project's), the words on it
 *   (its own, or the project's tagline), and Open or Locked (with the message
 *   a visitor gets when it rattles). Which projects have doors, and where they
 *   lead, stay in Admin → Projects.
 *   The card: shown or not, where round the wall (drag it there, or the
 *   slider; "Automatic" puts it between the first two doors), its height and
 *   its size. The pictures are Admin → Settings → Calling Card's.
 *
 * Saved as `museum.doors` and `museum.callingCard` (PATCH /api/admin/settings
 * { museum: { doors, callingCard } }; the server merges them into the
 * section, so the General settings tab's fields stay as they are). A door
 * style that changes nothing is dropped rather than stored.
 */
"use client";

import { CreditCard, DoorOpen, Lock, Maximize2, RotateCcw, Save } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import type { LogoStyle } from "@/lib/brand";
import type { Door } from "@/lib/museum/doors";
import { ROOM, doorPlacement } from "@/lib/museum/layout";
import { CARD_WIDTH, autoCardAngle, cardAngle, doorsUnderCard, isDefaultDoorStyle, styleDoors, toDegrees } from "@/lib/museum/scene";
import {
  CALLING_CARD_DEFAULTS,
  CARD_HEIGHT_MAX,
  CARD_HEIGHT_MIN,
  CARD_SCALE_MAX,
  CARD_SCALE_MIN,
  DEFAULT_DOOR_STYLE,
  DEFAULT_LOCKED_MESSAGE,
  DOOR_DESCRIPTION_MAX,
  DOOR_MESSAGE_MAX,
  LIGHT_MODES,
  LIGHT_MODE_LABELS,
  type CallingCardPlacement,
  type DoorStyle,
  type LightMode,
} from "@/lib/museum/settings";
import { cn } from "@/lib/utils";
import { Switch } from "../FieldInput";
import { toast } from "../toast";
import type { Selection } from "./SceneEditorCanvas";

const SceneEditorCanvas = dynamic(() => import("./SceneEditorCanvas"), {
  ssr: false,
  loading: () => <p className="grid h-full place-items-center font-mono text-xs text-white/60">Opening the room…</p>,
});

const PANEL = "space-y-5 rounded-2xl border bg-panel/40 p-5";
const LABEL = "mb-1.5 block text-sm font-medium";

function Segmented<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn("h-8 rounded-md px-3 text-sm transition-colors", value === option.value ? "bg-raised text-fg" : "text-muted hover:text-fg")}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Slider({ id, label, value, min, max, step, text, onChange, disabled }: { id: string; label: string; value: number; min: number; max: number; step: number; text: string; onChange: (value: number) => void; disabled?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex justify-between text-sm font-medium">
        <span>{label}</span>
        <span className="font-mono text-xs text-subtle">{text}</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
    </div>
  );
}

const round = (value: number, step: number) => Math.round(value / step) * step;

export function MuseumSceneEditor({
  doors,
  initialStyles,
  initialCard,
  card,
  logo,
  readOnly,
}: {
  /** The doors as their projects make them (unstyled). */
  doors: Door[];
  initialStyles: Record<string, DoorStyle>;
  initialCard: CallingCardPlacement;
  /** The Calling Card's pictures (Admin → Settings), or null. */
  card: { front: string; back: string | null } | null;
  logo: LogoStyle;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [styles, setStyles] = useState(initialStyles);
  const [placement, setPlacement] = useState(initialCard);
  const [saved, setSaved] = useState({ styles: initialStyles, placement: initialCard });
  const [selection, setSelection] = useState<Selection>(null);
  const [focus, setFocus] = useState<{ angle?: number; height?: number; at: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [side, setSide] = useState<"front" | "back">("front");
  const [light, setLight] = useState<LightMode>("dark");
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify({ styles, placement }) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const styled = useMemo(() => styleDoors(doors, styles), [doors, styles]);
  const angles = useMemo(() => doors.map((_, index) => doorPlacement(index, doors.length).angle), [doors]);
  const autoDegrees = Math.round(toDegrees(autoCardAngle(angles)));
  // Doors the card would cover part of, to warn about.
  const covered = card && placement.enabled ? doorsUnderCard(cardAngle(placement, angles), CARD_WIDTH * placement.scale, angles, ROOM.radius).map((index) => styled[index]?.name) : [];

  const styleOf = (slug: string) => styles[slug] ?? DEFAULT_DOOR_STYLE;
  const setStyle = (slug: string, patch: Partial<DoorStyle>) =>
    setStyles((all) => {
      const next = { ...DEFAULT_DOOR_STYLE, ...all[slug], ...patch };
      const copy = { ...all };
      if (isDefaultDoorStyle(next)) delete copy[slug];
      else copy[slug] = next;
      return copy;
    });
  const setCard = (patch: Partial<CallingCardPlacement>) => setPlacement((current) => ({ ...current, ...patch }));

  /** Pick from the list: select it and turn the view to face it. */
  function pick(next: Selection) {
    setSelection(next);
    if (next?.kind === "door") setFocus({ angle: angles[doors.findIndex((door) => door.slug === next.slug)] ?? 0, height: 1.45, at: Date.now() });
    if (next?.kind === "card") setFocus({ angle: cardAngle(placement, angles), height: placement.height, at: Date.now() });
  }

  const onDrag = useCallback((degrees: number, height: number) => {
    setPlacement((current) => ({
      ...current,
      angle: Math.round(degrees * 2) / 2 >= 360 ? 0 : Math.round(degrees * 2) / 2,
      height: Math.min(Math.max(round(height, 0.05), CARD_HEIGHT_MIN), CARD_HEIGHT_MAX),
    }));
  }, []);
  const onDragEnd = useCallback(() => setDragging(false), []);

  async function save() {
    setSaving(true);
    try {
      await adminApi("/api/admin/settings", { method: "PATCH", body: { museum: { doors: styles, callingCard: placement } } });
      setSaved({ styles, placement });
      toast.success("Saved. Visitors see it the next time they walk in.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Couldn't save the scene.");
    } finally {
      setSaving(false);
    }
  }

  const selectedDoor = selection?.kind === "door" ? styled.find((door) => door.slug === selection.slug) : undefined;
  const projectDoor = selection?.kind === "door" ? doors.find((door) => door.slug === selection.slug) : undefined;
  const style = selectedDoor ? styleOf(selectedDoor.slug) : null;
  const chip = (active: boolean) => cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors", active ? "border-accent/70 bg-accent/10 text-fg" : "text-muted hover:text-fg");

  return (
    <div className="pb-28">
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border bg-[#040205] sm:aspect-video">
            <SceneEditorCanvas
              doors={styled}
              logo={logo}
              card={card}
              placement={placement}
              selection={selection}
              onSelect={setSelection}
              dragging={dragging}
              onDragStart={() => !readOnly && setDragging(true)}
              onDrag={onDrag}
              onDragEnd={onDragEnd}
              side={side}
              light={light}
              focus={focus}
            />
            <p className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/50 px-3 py-1 text-[11px] text-white/80 backdrop-blur">
              Drag to look around · click a door or the card · drag the selected card along the wall
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2" aria-label="Pick something to edit">
            {styled.map((door) => (
              <button key={door.slug} type="button" onClick={() => pick({ kind: "door", slug: door.slug })} className={chip(selection?.kind === "door" && selection.slug === door.slug)}>
                <span className="size-2 rounded-full" style={{ background: door.accentColor }} aria-hidden="true" />
                {door.name}
                {door.locked ? <Lock size={12} aria-hidden="true" /> : null}
              </button>
            ))}
            <button type="button" onClick={() => pick({ kind: "card" })} className={chip(selection?.kind === "card")}>
              <CreditCard size={13} aria-hidden="true" /> Calling card
            </button>
            <button type="button" onClick={() => setFocus({ at: Date.now() })} className={chip(false)} title="Back to the view of the whole room">
              <Maximize2 size={13} aria-hidden="true" /> Whole room
            </button>
            <span className="ml-auto">
              <Segmented label="Preview light" value={light} onChange={setLight} options={LIGHT_MODES.map((mode) => ({ value: mode, label: LIGHT_MODE_LABELS[mode] }))} />
            </span>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Selected">
          {selectedDoor && style && projectDoor ? (
            <div className={PANEL}>
              <div>
                <p className="kicker">Door</p>
                <h2 className="mt-1 text-lg font-semibold">{selectedDoor.name}</h2>
                <p className="mt-1 text-xs text-subtle">Its project, address and whether it has a door at all are in <Link href="/admin/projects" className="underline hover:text-fg">Admin → Projects</Link>.</p>
              </div>
              <div>
                <p className={LABEL}>Colour</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Segmented
                    label="Colour"
                    value={style.color === null ? "project" : "own"}
                    disabled={readOnly}
                    onChange={(choice) => setStyle(selectedDoor.slug, { color: choice === "own" ? projectDoor.accentColor.toUpperCase() : null })}
                    options={[{ value: "project", label: "The project's" }, { value: "own", label: "Its own" }]}
                  />
                  {style.color !== null ? (
                    <span className="flex items-center gap-2">
                      <input type="color" aria-label="Door colour picker" value={style.color} disabled={readOnly} onChange={(e) => setStyle(selectedDoor.slug, { color: e.target.value.toUpperCase() })} className="h-9 w-12 cursor-pointer rounded-md border bg-panel p-1" />
                      <input
                        aria-label="Door colour"
                        value={style.color}
                        disabled={readOnly}
                        onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && setStyle(selectedDoor.slug, { color: e.target.value.toUpperCase() })}
                        className="admin-input w-28 font-mono"
                      />
                    </span>
                  ) : null}
                </div>
              </div>
              <div>
                <p className={LABEL}>Words on the door</p>
                <Segmented
                  label="Words on the door"
                  value={style.description === null ? "project" : "own"}
                  disabled={readOnly}
                  onChange={(choice) => setStyle(selectedDoor.slug, { description: choice === "own" ? projectDoor.description : null })}
                  options={[{ value: "project", label: "The tagline" }, { value: "own", label: "Its own" }]}
                />
                {style.description !== null ? (
                  <>
                    <textarea
                      aria-label="The door's words"
                      rows={3}
                      value={style.description}
                      maxLength={DOOR_DESCRIPTION_MAX}
                      disabled={readOnly}
                      onChange={(e) => setStyle(selectedDoor.slug, { description: e.target.value })}
                      placeholder="Empty: no words on the door"
                      className="admin-input mt-2 resize-y"
                    />
                    <p className="mt-1 text-xs text-subtle">
                      {style.description.length}/{DOOR_DESCRIPTION_MAX}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs text-subtle">{projectDoor.description || "This project has no tagline."}</p>
                )}
              </div>
              <div>
                <p className={LABEL}>Door</p>
                <Segmented
                  label="Door open or locked"
                  value={style.locked ? "locked" : "open"}
                  disabled={readOnly}
                  onChange={(choice) => setStyle(selectedDoor.slug, { locked: choice === "locked" })}
                  options={[{ value: "open", label: "Open" }, { value: "locked", label: "Locked" }]}
                />
                {style.locked ? (
                  <>
                    <label htmlFor="door-message" className="mb-1.5 mt-3 block text-xs text-muted">
                      What a visitor reads when it rattles
                    </label>
                    <input
                      id="door-message"
                      value={style.lockedMessage}
                      maxLength={DOOR_MESSAGE_MAX}
                      disabled={readOnly}
                      onChange={(e) => setStyle(selectedDoor.slug, { lockedMessage: e.target.value })}
                      placeholder={DEFAULT_LOCKED_MESSAGE}
                      className="admin-input"
                    />
                    <p className="mt-1 text-xs text-subtle">The door stays in the room with a red lamp and says LOCKED; on /museum&apos;s list it&apos;s no longer a link.</p>
                  </>
                ) : null}
              </div>
              <Button size="sm" variant="ghost" disabled={readOnly || !styles[selectedDoor.slug]} onClick={() => setStyle(selectedDoor.slug, DEFAULT_DOOR_STYLE)}>
                <RotateCcw size={14} aria-hidden="true" /> As the project says
              </Button>
            </div>
          ) : selection?.kind === "card" ? (
            <div className={PANEL}>
              <div>
                <p className="kicker">Calling card</p>
                <p className="mt-1 text-xs text-subtle">
                  The pictures are in <Link href="/admin/settings" className="underline hover:text-fg">Admin → Settings → Calling Card</Link>. Visitors see it turn over as they walk up, and E (or Open) shows it up close to download.
                </p>
              </div>
              {!card ? <p className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm">No calling card yet: upload its front in Settings first.</p> : null}
              <div className="flex items-center justify-between gap-4 rounded-xl border p-3">
                <label htmlFor="card-enabled" className="text-sm">
                  Show it in the room
                </label>
                <Switch id="card-enabled" checked={placement.enabled} disabled={readOnly} onChange={(enabled) => setCard({ enabled })} label="Show the calling card in the room" />
              </div>
              <div className={cn("space-y-5", !placement.enabled && "opacity-50")}>
                <div>
                  <Slider
                    id="card-angle"
                    label="Round the room"
                    value={placement.angle ?? autoDegrees}
                    min={0}
                    max={359.5}
                    step={0.5}
                    text={placement.angle === null ? `${autoDegrees}° (automatic)` : `${placement.angle}°`}
                    disabled={readOnly || !placement.enabled}
                    onChange={(angle) => setCard({ angle })}
                  />
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-subtle">
                    <span>0° is where a visitor first looks. Or drag the card in the room.</span>
                    <Button size="sm" variant="ghost" disabled={readOnly || placement.angle === null} onClick={() => setCard({ angle: null })}>
                      Automatic
                    </Button>
                  </div>
                </div>
                {covered.length ? (
                  <p role="status" className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs">
                    It covers part of {covered.join(" and ")}&apos;s door: slide it along the wall, or make it smaller.
                  </p>
                ) : null}
                <Slider id="card-height" label="Height" value={placement.height} min={CARD_HEIGHT_MIN} max={CARD_HEIGHT_MAX} step={0.05} text={`${placement.height.toFixed(2)} m`} disabled={readOnly || !placement.enabled} onChange={(height) => setCard({ height })} />
                <Slider id="card-size" label="Size" value={placement.scale} min={CARD_SCALE_MIN} max={CARD_SCALE_MAX} step={0.05} text={`${placement.scale.toFixed(2)}× (${(1.75 * placement.scale).toFixed(2)} m wide)`} disabled={readOnly || !placement.enabled} onChange={(scale) => setCard({ scale })} />
                {card?.back ? (
                  <div>
                    <p className={LABEL}>Show here</p>
                    <Segmented label="Which side to show here" value={side} onChange={setSide} options={[{ value: "front", label: "Front" }, { value: "back", label: "Back" }]} />
                  </div>
                ) : null}
                <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => setPlacement(CALLING_CARD_DEFAULTS)}>
                  <RotateCcw size={14} aria-hidden="true" /> Back to the defaults
                </Button>
              </div>
            </div>
          ) : (
            <div className={PANEL}>
              <p className="kicker">Scene editor</p>
              <p className="text-sm text-muted">Click a door or the calling card in the room (or pick one under it) to change it.</p>
              <ul className="space-y-1.5 text-sm">
                {styled.map((door) => (
                  <li key={door.slug} className="flex items-center gap-2">
                    <DoorOpen size={14} aria-hidden="true" className="text-subtle" />
                    <span className="flex-1 truncate">{door.name}</span>
                    <span className={cn("font-mono text-[11px] uppercase", door.locked ? "text-down" : "text-subtle")}>{door.locked ? "locked" : styles[door.slug] ? "edited" : "as the project"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          {dirty && !saving ? (
            <Button
              variant="ghost"
              className="ml-auto"
              onClick={() => {
                setStyles(saved.styles);
                setPlacement(saved.placement);
              }}
            >
              Discard
            </Button>
          ) : null}
          <a href="/museum" target="_blank" rel="noopener" className={cn("inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-fg", !(dirty && !saving) && "ml-auto")}>
            Open the room
          </a>
          <Button disabled={readOnly || saving || !dirty} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
