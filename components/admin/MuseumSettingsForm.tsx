/**
 * components/admin/MuseumSettingsForm.tsx — Admin → Museum Room: the visitor
 * tools, Filter Vision's looks, and the minimap (v1.3).
 *
 * The owner, 12/05/26: kalamari.arts' and scriptovernovel.music's museum
 * buttons, and the minimap's settings "same codebase ng UI layout sa
 * kalamari.arts". The minimap part follows kalamari's MinimapHudSection: a
 * live preview on top (the real drawing, drawMinimap() from the museum, fed a
 * sample visitor walking round the room, another visitor, and a door being
 * aimed at), then size, colours and the label. Filter Vision follows
 * kalamari's General Settings: the five built-in looks on or off, and up to
 * five of the owner's own colours.
 *
 * Saved as the `museum` section of the site settings (PATCH
 * /api/admin/settings { museum }); the Museum Room reads it on its next visit.
 * Since v1.5 it sends only its own fields (GENERAL_MUSEUM_FIELDS): the Scene
 * editor tab saves the doors and the Calling Card into the same section, and
 * the server merges field by field, so neither tab puts back the other's
 * older values.
 */
"use client";

import { Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { drawMinimap } from "@/components/museum/hud/drawMinimap";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import {
  GENERAL_MUSEUM_FIELDS,
  LIGHT_MODES,
  LIGHT_MODE_LABELS,
  MINIMAP_DEFAULTS,
  MINIMAP_LABEL_FONTS,
  MINIMAP_LABEL_POSITIONS,
  MINIMAP_LABEL_STYLES,
  MINIMAP_MAX_LABEL_LENGTH,
  MINIMAP_MAX_LABEL_SIZE,
  MINIMAP_MAX_LABEL_SPACING,
  MINIMAP_MAX_SIZE,
  MINIMAP_MIN_LABEL_SIZE,
  MINIMAP_MIN_LABEL_SPACING,
  MINIMAP_MIN_SIZE,
  MUSEUM_TOOLS,
  type MinimapConfig,
  type MuseumSettings,
  type MuseumTool,
} from "@/lib/museum/settings";
import {
  BUILT_IN_VISION_FILTERS,
  CUSTOM_BRIGHTNESS_MAX,
  CUSTOM_BRIGHTNESS_MIN,
  CUSTOM_FILTER_MAX,
  CUSTOM_INTENSITY_MAX,
  CUSTOM_INTENSITY_MIN,
  DEFAULT_CUSTOM_FILTER,
  customFilterCss,
} from "@/lib/museum/visionFilters";
import { cn } from "@/lib/utils";
import { AdminSelect } from "./AdminSelect";
import { Switch } from "./FieldInput";
import { toast } from "./toast";

const FIELDSET = "space-y-5 rounded-2xl border bg-panel/40 p-5";
const LABEL = "mb-1.5 block text-sm font-medium";
const HINT = "mt-1 text-xs text-subtle";

function ColorField({ id, label, value, onChange, disabled }: { id: string; label: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 cursor-pointer rounded-md border bg-panel p-1" />
        <input id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="admin-input w-28 font-mono" />
      </div>
    </div>
  );
}

function Slider({ id, label, value, min, max, step = 1, unit = "", onChange, disabled }: { id: string; label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (value: number) => void; disabled?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex justify-between text-sm font-medium">
        <span>{label}</span>
        <span className="font-mono text-xs text-subtle">
          {value}
          {unit}
        </span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" />
    </div>
  );
}

/** The minimap preview: the museum's own drawing, with a sample visitor walking round the room. */
function MinimapPreview({ config }: { config: MinimapConfig }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(config.width * dpr);
    canvas.height = Math.round(config.height * dpr);
    const doorAngles = [0, 1, 2, 3, 4].map((i) => (i / 5) * Math.PI * 2);
    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      // A slow loop round the room, facing the way it walks; the door ahead lights up.
      const angle = t * 0.35;
      const x = Math.sin(angle) * 3.4;
      const z = -Math.cos(angle) * 3.4;
      const yaw = -angle - Math.PI / 2;
      const target = Math.floor(((angle + Math.PI / 2) / (Math.PI * 2)) * 5 + 0.5) % 5;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMinimap(ctx, config.width, config.height, { x, z, yaw, target }, { radius: 7.5, doorAngles }, [{ x: -1.8, z: 1.2 }, { x: 2.6, z: 2.2 }], config);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [config]);
  return (
    <div className="inline-block rounded-2xl border border-white/10 bg-[#0b0a0e] p-1">
      <canvas ref={canvasRef} style={{ width: config.width, height: config.height }} aria-label="Minimap preview" role="img" />
    </div>
  );
}

export function MuseumSettingsForm({ initial, readOnly }: { initial: MuseumSettings; readOnly: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setTool = (tool: MuseumTool, on: boolean) => setValues((v) => ({ ...v, tools: { ...v.tools, [tool]: on } }));
  const setMap = (patch: Partial<MinimapConfig>) => setValues((v) => ({ ...v, minimap: { ...v.minimap, ...patch } }));
  const custom = values.filters.custom;
  const setCustom = (next: typeof custom) => setValues((v) => ({ ...v, filters: { ...v.filters, custom: next } }));

  async function save() {
    setSaving(true);
    try {
      // Only this tab's fields: the Scene editor's doors and card stay as saved there.
      const mine = Object.fromEntries(GENERAL_MUSEUM_FIELDS.map((field) => [field, values[field]]));
      await adminApi("/api/admin/settings", { method: "PATCH", body: { museum: mine } });
      setSaved(values);
      toast.success("Saved. Visitors get it the next time they walk in.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Couldn't save the Museum Room's settings.");
    } finally {
      setSaving(false);
    }
  }

  const map = values.minimap;

  return (
    <div className="space-y-6 pb-28">
      <fieldset className={FIELDSET}>
        <legend className="sr-only">Visitor tools</legend>
        <h2 className="kicker">Visitor tools</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(Object.keys(MUSEUM_TOOLS) as MuseumTool[]).map((tool) => (
            <div key={tool} className="flex items-start justify-between gap-4 rounded-xl border p-3">
              <label htmlFor={`tool-${tool}`} className="text-sm">
                {MUSEUM_TOOLS[tool]}
              </label>
              <Switch id={`tool-${tool}`} checked={values.tools[tool]} onChange={(on) => setTool(tool, on)} disabled={readOnly} label={MUSEUM_TOOLS[tool]} />
            </div>
          ))}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="museum-light" className={LABEL}>
              The light a first visit walks into
            </label>
            <AdminSelect id="museum-light" value={values.defaultLight} disabled={readOnly} onChange={(e) => setValues((v) => ({ ...v, defaultLight: e.target.value as MuseumSettings["defaultLight"] }))}>
              {LIGHT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {LIGHT_MODE_LABELS[mode]}
                  {mode === "dark" ? " (as it always was)" : ""}
                </option>
              ))}
            </AdminSelect>
            <p className={HINT}>After that, each visitor&apos;s own pick (L) is remembered on their device.</p>
          </div>
          <div>
            <label htmlFor="museum-watermark" className={LABEL}>
              Words beside the logo on saved photos
            </label>
            <input id="museum-watermark" value={values.watermarkText} maxLength={40} disabled={readOnly} onChange={(e) => setValues((v) => ({ ...v, watermarkText: e.target.value }))} className="admin-input" />
            <p className={HINT}>Saved photos (R) carry the Horyezon ring from Admin → Logo and these words in the bottom-right corner. Empty: the ring alone.</p>
          </div>
        </div>
      </fieldset>

      <fieldset className={cn(FIELDSET, !values.tools.filters && "opacity-60")}>
        <legend className="sr-only">Filter Vision</legend>
        <h2 className="kicker">Filter Vision (Q)</h2>
        <p className="text-sm text-muted">Visitors cycle Normal → each look that&apos;s on → Normal. Saved photos and 360° photos keep the look on screen.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {BUILT_IN_VISION_FILTERS.map((filter) => {
            const on = values.filters.enabledBuiltIns.includes(filter.id);
            return (
              <div key={filter.id} className="flex items-center gap-3 rounded-xl border p-3">
                <span className="size-10 shrink-0 rounded-lg bg-gradient-to-br from-sky-400 via-rose-400 to-amber-300" style={{ filter: filter.css }} aria-hidden="true" />
                <label htmlFor={`filter-${filter.id}`} className="min-w-0 flex-1 text-sm">
                  {filter.label}
                </label>
                <Switch
                  id={`filter-${filter.id}`}
                  checked={on}
                  disabled={readOnly}
                  label={filter.label}
                  onChange={(next) =>
                    setValues((v) => ({
                      ...v,
                      filters: { ...v.filters, enabledBuiltIns: next ? [...v.filters.enabledBuiltIns, filter.id] : v.filters.enabledBuiltIns.filter((id) => id !== filter.id) },
                    }))
                  }
                />
              </div>
            );
          })}
        </div>
        <div className="space-y-3">
          <p className="text-sm font-medium">Your own looks</p>
          {custom.map((filter, index) => (
            <div key={filter.id} className="grid items-end gap-3 rounded-xl border p-3 md:grid-cols-[auto_1fr_auto_1fr_1fr_auto]">
              <span className="size-10 rounded-lg bg-gradient-to-br from-sky-400 via-rose-400 to-amber-300" style={{ filter: customFilterCss(filter) }} aria-hidden="true" />
              <div>
                <label htmlFor={`custom-${filter.id}-label`} className={LABEL}>
                  Name
                </label>
                <input id={`custom-${filter.id}-label`} value={filter.label} maxLength={40} disabled={readOnly} onChange={(e) => setCustom(custom.map((f, i) => (i === index ? { ...f, label: e.target.value } : f)))} className="admin-input" />
              </div>
              <ColorField id={`custom-${filter.id}-color`} label="Colour" value={filter.color} disabled={readOnly} onChange={(color) => setCustom(custom.map((f, i) => (i === index ? { ...f, color } : f)))} />
              <Slider id={`custom-${filter.id}-intensity`} label="Strength" value={filter.intensity} min={CUSTOM_INTENSITY_MIN} max={CUSTOM_INTENSITY_MAX} step={0.05} disabled={readOnly} onChange={(intensity) => setCustom(custom.map((f, i) => (i === index ? { ...f, intensity } : f)))} />
              <Slider id={`custom-${filter.id}-brightness`} label="Brightness" value={filter.brightness} min={CUSTOM_BRIGHTNESS_MIN} max={CUSTOM_BRIGHTNESS_MAX} step={0.05} disabled={readOnly} onChange={(brightness) => setCustom(custom.map((f, i) => (i === index ? { ...f, brightness } : f)))} />
              <Button variant="ghost" size="sm" disabled={readOnly} onClick={() => setCustom(custom.filter((_, i) => i !== index))} aria-label={`Remove ${filter.label}`} className="hover:text-down">
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
          {custom.length < CUSTOM_FILTER_MAX ? (
            <Button variant="secondary" size="sm" disabled={readOnly} onClick={() => setCustom([...custom, { id: `custom-${Date.now().toString(36)}`, ...DEFAULT_CUSTOM_FILTER }])}>
              <Plus size={14} /> Add a look
            </Button>
          ) : null}
        </div>
      </fieldset>

      <fieldset className={cn(FIELDSET, !map.enabled && "opacity-70")}>
        <legend className="sr-only">Minimap</legend>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="kicker">Minimap</h2>
            <p className="mt-1 text-sm text-muted">The radar card in the corner of the room: the wall, the doors (the one aimed at glows), other visitors, and the visitor as a wedge. Bottom-left on a computer; on a phone, smaller, under the top bar.</p>
          </div>
          <Switch id="minimap-enabled" checked={map.enabled} disabled={readOnly} onChange={(enabled) => setMap({ enabled })} label="Show the minimap" />
        </div>

        <div className="flex flex-wrap items-start gap-6">
          <div>
            <p className="mb-1.5 text-xs text-subtle">Preview (the room&apos;s own drawing)</p>
            <MinimapPreview config={map} />
          </div>
          <div className="min-w-[16rem] flex-1 space-y-4">
            <Slider id="minimap-width" label="Width" unit=" px" value={map.width} min={MINIMAP_MIN_SIZE} max={MINIMAP_MAX_SIZE} disabled={readOnly} onChange={(width) => setMap({ width })} />
            <Slider id="minimap-height" label="Height" unit=" px" value={map.height} min={MINIMAP_MIN_SIZE} max={MINIMAP_MAX_SIZE} disabled={readOnly} onChange={(height) => setMap({ height })} />
            <Button variant="ghost" size="sm" disabled={readOnly} onClick={() => setMap({ ...MINIMAP_DEFAULTS, enabled: map.enabled })}>
              <RotateCcw size={14} /> Back to the defaults
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ColorField id="minimap-player" label="You (the wedge)" value={map.playerColor} disabled={readOnly} onChange={(playerColor) => setMap({ playerColor })} />
          <ColorField id="minimap-door" label="Doors" value={map.doorColor} disabled={readOnly} onChange={(doorColor) => setMap({ doorColor })} />
          <ColorField id="minimap-active" label="The door aimed at" value={map.activeColor} disabled={readOnly} onChange={(activeColor) => setMap({ activeColor })} />
          <ColorField id="minimap-peer" label="Other visitors" value={map.peerColor} disabled={readOnly} onChange={(peerColor) => setMap({ peerColor })} />
          <ColorField id="minimap-room" label="The wall" value={map.roomColor} disabled={readOnly} onChange={(roomColor) => setMap({ roomColor })} />
        </div>

        <div className="space-y-4 border-t pt-4">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="minimap-label-on" className="text-sm font-medium">
              Show the room&apos;s name on the card
            </label>
            <Switch id="minimap-label-on" checked={map.labelEnabled} disabled={readOnly} onChange={(labelEnabled) => setMap({ labelEnabled })} label="Show the room's name" />
          </div>
          <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", !map.labelEnabled && "opacity-60")}>
            <div>
              <label htmlFor="minimap-label" className={LABEL}>
                Name
              </label>
              <input id="minimap-label" value={map.label} maxLength={MINIMAP_MAX_LABEL_LENGTH} disabled={readOnly} onChange={(e) => setMap({ label: e.target.value })} className="admin-input" />
            </div>
            <div>
              <label htmlFor="minimap-font" className={LABEL}>
                Font
              </label>
              <AdminSelect id="minimap-font" value={map.labelFont} disabled={readOnly} onChange={(e) => setMap({ labelFont: e.target.value as MinimapConfig["labelFont"] })}>
                {Object.entries(MINIMAP_LABEL_FONTS).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </AdminSelect>
            </div>
            <div>
              <label htmlFor="minimap-style" className={LABEL}>
                Style
              </label>
              <AdminSelect id="minimap-style" value={map.labelStyle} disabled={readOnly} onChange={(e) => setMap({ labelStyle: e.target.value as MinimapConfig["labelStyle"] })}>
                {MINIMAP_LABEL_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {style.replace("-", " and ").replace(/^./, (c) => c.toUpperCase())}
                  </option>
                ))}
              </AdminSelect>
            </div>
            <div>
              <label htmlFor="minimap-position" className={LABEL}>
                Where
              </label>
              <AdminSelect id="minimap-position" value={map.labelPosition} disabled={readOnly} onChange={(e) => setMap({ labelPosition: e.target.value as MinimapConfig["labelPosition"] })}>
                {MINIMAP_LABEL_POSITIONS.map((position) => (
                  <option key={position} value={position}>
                    {position.replace("-", " ").replace(/^./, (c) => c.toUpperCase())}
                  </option>
                ))}
              </AdminSelect>
            </div>
            <ColorField id="minimap-label-color" label="Colour" value={map.labelColor} disabled={readOnly} onChange={(labelColor) => setMap({ labelColor })} />
            <div className="flex items-center justify-between gap-4 self-end rounded-xl border p-3">
              <label htmlFor="minimap-upper" className="text-sm">
                Capitals (signage look)
              </label>
              <Switch id="minimap-upper" checked={map.labelUppercase} disabled={readOnly} onChange={(labelUppercase) => setMap({ labelUppercase })} label="Capitals" />
            </div>
            <Slider id="minimap-label-size" label="Size" unit=" px" value={map.labelSize} min={MINIMAP_MIN_LABEL_SIZE} max={MINIMAP_MAX_LABEL_SIZE} disabled={readOnly} onChange={(labelSize) => setMap({ labelSize })} />
            <Slider id="minimap-label-spacing" label="Spacing" unit=" px" value={map.labelSpacing} min={MINIMAP_MIN_LABEL_SPACING} max={MINIMAP_MAX_LABEL_SPACING} disabled={readOnly} onChange={(labelSpacing) => setMap({ labelSpacing })} />
          </div>
        </div>
      </fieldset>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          <a href="/museum" target="_blank" rel="noopener" className="ml-auto inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-fg">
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
