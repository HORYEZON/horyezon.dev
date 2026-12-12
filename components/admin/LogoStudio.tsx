/**
 * components/admin/LogoStudio.tsx — Admin → Logo.
 *
 * Edits the "logo" section of the site settings: each ring's colour, speed,
 * direction and thickness, the glow, each place's logo (how it moves: still,
 * always, or on hover, at its own speed; and, since v1.4, a thickness or glow
 * of its own, or the same as everywhere), and the icon background and shape.
 * "Apply to all places" (v1.4, the owner's "set as one or global all") gives
 * every place one place's settings.
 * Everything inside the studio uses the real <Logo> with the same CSS the
 * site gets (lib/brand.ts → logoCssVars / logoPlaceCss), scoped to the
 * studio, so what you see before saving is what ships.
 *
 * Downloads are made here in the browser from the same drawing as the icons
 * (lib/brand.ts → ringSvg): SVG (still or turning) and PNG at 512–2048 px,
 * transparent or on the icon background.
 *
 * Saved with PATCH /api/admin/settings { logo }. The favicon, app icons and
 * share cards are redrawn on save.
 */
"use client";

import { CopyCheck, Download, RotateCcw, RotateCw, Save, Shuffle, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { AdminApiError, adminApi } from "@/lib/admin/client";
import {
  DEFAULT_LOGO,
  HOVERLESS_PLACES,
  LOGO_PLACES,
  LOGO_PLACE_LABELS,
  PLACE_SPEEDS,
  THICKNESS_MAX,
  THICKNESS_MIN,
  applyPlaceToAll,
  logoCssVars,
  logoPlaceCss,
  ringSvg,
  type LogoPlace,
  type LogoStyle,
  type PlaceStyle,
  type RingStyle,
} from "@/lib/brand";
import { suggestBackgrounds } from "@/lib/color";
import { cn } from "@/lib/utils";
import { AdminSelect } from "./AdminSelect";
import { FieldInput } from "./FieldInput";
import { LogoActualPreview, type PreviewSite } from "./LogoActualPreview";
import { toast } from "./toast";

/** "--a:1;--b:2" → { "--a": "1", "--b": "2" }, for a style={} prop. */
function styleFrom(vars: string): React.CSSProperties {
  return Object.fromEntries(vars.split(";").map((pair) => pair.split(/:(.*)/s).slice(0, 2))) as React.CSSProperties;
}

const PREVIEW_PAGES = {
  dark: { label: "Dark page", background: "#040205" },
  light: { label: "Light page", background: "#FAFAFB" },
  icon: { label: "Icon", background: null },
} as const;

function download(name: string, blob: Blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

/** Rasterises an SVG document to a PNG of `size` px. */
async function svgToPng(svg: string, size: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image(size, size);
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(image, 0, 0, size, size);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG failed"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Segmented<T extends string>({ value, options, onChange, disabled, label }: { value: T; options: Array<{ value: T; label: React.ReactNode; title?: string }>; onChange: (value: T) => void; disabled?: boolean; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          title={option.title}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm transition-colors", value === option.value ? "bg-raised text-fg" : "text-muted hover:text-fg")}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function RingControls({ name, ring, onChange, disabled }: { name: "outer" | "inner"; ring: RingStyle; onChange: (ring: RingStyle) => void; disabled: boolean }) {
  const title = name === "outer" ? "Outer ring" : "Inner ring";
  return (
    <fieldset className="rounded-2xl border bg-panel/40 p-5">
      <legend className="sr-only">{title}</legend>
      <h2 className="kicker">{title}</h2>
      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor={`field-${name}-color`} className="mb-1.5 block text-sm font-medium">
            Colour
          </label>
          <FieldInput field={{ name: `${name}-color`, label: `${title} colour`, type: "color" }} value={ring.color} disabled={disabled} uploadsEnabled={false} onChange={(color) => onChange({ ...ring, color: String(color).toUpperCase() })} />
        </div>
        <div>
          <label htmlFor={`${name}-seconds`} className="mb-1.5 flex justify-between text-sm font-medium">
            <span>Speed</span>
            <span className="font-mono text-xs text-subtle">{ring.seconds ? `one turn every ${ring.seconds}s` : "still"}</span>
          </label>
          {/* Left is still; further right is a shorter turn (faster). */}
          <input
            id={`${name}-seconds`}
            type="range"
            min={0}
            max={120}
            step={1}
            disabled={disabled}
            value={ring.seconds ? 121 - Math.min(ring.seconds, 120) : 0}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({ ...ring, seconds: v === 0 ? 0 : 121 - v });
            }}
            className="w-full accent-[rgb(var(--accent))]"
            aria-valuetext={ring.seconds ? `one turn every ${ring.seconds} seconds` : "still"}
          />
        </div>
        <Segmented
          label={`${title} direction`}
          value={ring.direction}
          disabled={disabled}
          onChange={(direction) => onChange({ ...ring, direction })}
          options={[
            { value: "cw", label: <><RotateCw size={14} aria-hidden="true" /> Clockwise</> },
            { value: "ccw", label: <><RotateCcw size={14} aria-hidden="true" /> Counter-clockwise</> },
          ]}
        />
        <div>
          <label htmlFor={`${name}-thickness`} className="mb-1.5 flex justify-between text-sm font-medium">
            <span>Thickness</span>
            <span className="font-mono text-xs text-subtle">{ring.thickness === 1 ? "1× (the original hairline)" : `${ring.thickness}×`}</span>
          </label>
          <input
            id={`${name}-thickness`}
            type="range"
            min={THICKNESS_MIN}
            max={THICKNESS_MAX}
            step={0.05}
            disabled={disabled}
            value={ring.thickness}
            onChange={(e) => onChange({ ...ring, thickness: Number(e.target.value) })}
            className="w-full accent-[rgb(var(--accent))]"
          />
        </div>
      </div>
    </fieldset>
  );
}

/** A ring's turn at a place's speed, for the speed label: "4s a turn". */
function turnLabel(seconds: number, speed: number): string {
  if (!seconds) return "rings still";
  const t = seconds / speed;
  return `${t < 10 ? Number(t.toFixed(1)) : Math.round(t)}s a turn`;
}

/** The step of PLACE_SPEEDS nearest `speed`, for the speed slider. */
const speedIndex = (speed: number) => PLACE_SPEEDS.reduce((best, step, i) => (Math.abs(step - speed) < Math.abs(PLACE_SPEEDS[best] - speed) ? i : best), 0);

/** One line of a place's settings: a caption, then its controls. */
function PlaceLine({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[5rem_1fr] sm:items-center">
      <span className="text-xs text-muted">{caption}</span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{children}</div>
    </div>
  );
}

/** A setting a place can take from everywhere ("Same as …") or have its own of. */
function OwnValue({
  label,
  sameLabel,
  sameText,
  value,
  fallback,
  min,
  max,
  step,
  format,
  onChange,
  disabled,
}: {
  label: string;
  sameLabel: string;
  /** What "same" amounts to right now, shown while the place has none of its own. */
  sameText: string;
  value: number | null;
  /** Where the slider starts when "Own" is picked: what the place had. */
  fallback: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number | null) => void;
  disabled: boolean;
}) {
  const own = value !== null;
  return (
    <>
      <Segmented
        label={label}
        value={own ? "own" : "same"}
        disabled={disabled}
        onChange={(choice) => onChange(choice === "own" ? fallback : null)}
        options={[
          { value: "same", label: sameLabel },
          { value: "own", label: "Own" },
        ]}
      />
      <label className={cn("flex min-w-[12rem] flex-1 items-center gap-3 text-xs text-subtle", !own && "opacity-50")}>
        <span className="w-32 shrink-0 font-mono">{own ? format(value) : sameText}</span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value ?? fallback}
          disabled={disabled || !own}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-[rgb(var(--accent))]"
          aria-label={label}
        />
      </label>
    </>
  );
}

const glowText = (glow: number) => (glow ? `${Math.round(glow * 100)}%` : "none");

/** One place's logo: how it moves, its thickness and glow, a sample to point at, and "apply to all". */
function PlaceRow({
  place,
  style,
  logo,
  onChange,
  onApplyAll,
  disabled,
}: {
  place: LogoPlace;
  style: PlaceStyle;
  logo: LogoStyle;
  onChange: (style: PlaceStyle) => void;
  onApplyAll: () => void;
  disabled: boolean;
}) {
  const label = LOGO_PLACE_LABELS[place];
  // A ceiling or a page with nothing else on it can't be pointed at: still or always.
  const hoverless = HOVERLESS_PLACES.includes(place);
  const triggers: Array<{ value: PlaceStyle["trigger"]; label: string }> = hoverless
    ? [{ value: "still", label: "Still" }, { value: "always", label: "Always" }]
    : [{ value: "still", label: "Still" }, { value: "always", label: "Always" }, { value: "hover", label: "On hover" }];
  const turn = turnLabel(logo.outer.seconds || logo.inner.seconds, style.speed);
  const ringsThickness = logo.outer.thickness === logo.inner.thickness ? `${logo.outer.thickness}×` : `${logo.outer.thickness}× / ${logo.inner.thickness}×`;
  return (
    <li className="grid items-start gap-3 py-5 sm:grid-cols-[3.5rem_1fr]">
      {/* The sample sits in a button, like the real logos sit in links, so "on hover" can be tried here. */}
      <button type="button" className="flex size-14 items-center justify-center rounded-xl border bg-bg" aria-label={`Sample: ${label}`}>
        <Logo size={place === "hero" || place === "museum" || place === "maintenance" ? 40 : 28} place={place} />
      </button>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">{label}</p>
          <Button size="sm" variant="ghost" disabled={disabled} onClick={onApplyAll} title="Give every place this one's movement, speed, thickness and glow">
            <CopyCheck size={14} aria-hidden="true" /> Apply to all places
          </Button>
        </div>
        <PlaceLine caption="Moves">
          <Segmented label={`${label}: how it moves`} value={hoverless && style.trigger === "hover" ? "always" : style.trigger} disabled={disabled} onChange={(trigger) => onChange({ ...style, trigger })} options={triggers} />
          <label className={cn("flex min-w-[12rem] flex-1 items-center gap-3 text-xs text-subtle", style.trigger === "still" && "opacity-50")}>
            <span className="w-32 shrink-0 font-mono" title="How long a turn of the outer ring takes here">
              {style.speed}× · {turn}
            </span>
            {/* Steps rather than a straight line: 0.25× to 30× with room at both ends. */}
            <input
              type="range"
              min={0}
              max={PLACE_SPEEDS.length - 1}
              step={1}
              value={speedIndex(style.speed)}
              disabled={disabled || style.trigger === "still"}
              onChange={(e) => onChange({ ...style, speed: PLACE_SPEEDS[Number(e.target.value)] })}
              className="w-full accent-[rgb(var(--accent))]"
              aria-label={`${label}: speed`}
              aria-valuetext={`${style.speed} times the rings' speed, ${turn}`}
            />
          </label>
        </PlaceLine>
        <PlaceLine caption="Thickness">
          <OwnValue
            label={`${label}: thickness`}
            sameLabel="Same as the rings"
            sameText={ringsThickness}
            value={style.thickness}
            fallback={logo.outer.thickness}
            min={THICKNESS_MIN}
            max={THICKNESS_MAX}
            step={0.05}
            format={(value) => `${value}×`}
            disabled={disabled}
            onChange={(thickness) => onChange({ ...style, thickness })}
          />
        </PlaceLine>
        <PlaceLine caption="Glow">
          <OwnValue
            label={`${label}: glow`}
            sameLabel="Same as the logo"
            sameText={glowText(logo.glow)}
            value={style.glow}
            fallback={logo.glow}
            min={0}
            max={1}
            step={0.05}
            format={glowText}
            disabled={disabled}
            onChange={(glow) => onChange({ ...style, glow })}
          />
        </PlaceLine>
      </div>
    </li>
  );
}

export function LogoStudio({ initial, readOnly, site }: { initial: LogoStyle; readOnly: boolean; site: PreviewSite }) {
  const router = useRouter();
  const [logo, setLogo] = useState<LogoStyle>(initial);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState<keyof typeof PREVIEW_PAGES>("dark");
  const [pngSize, setPngSize] = useState("1024");
  const [pngBackground, setPngBackground] = useState<"transparent" | "icon">("transparent");

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (next: Partial<LogoStyle>) => {
    setLogo((current) => ({ ...current, ...next }));
    setDirty(true);
  };

  const vars = useMemo(() => logoCssVars(logo), [logo]);
  const suggestions = useMemo(() => suggestBackgrounds([logo.outer.color, logo.inner.color]), [logo.outer.color, logo.inner.color]);
  const previewStyle = (which: "dark" | "light") =>
    // The light preview also needs the light theme's ink for a ring that falls back to it.
    which === "light" ? { ...styleFrom(vars.light), "--fg": "10 10 12" } : { ...styleFrom(vars.light), ...styleFrom(vars.dark) };

  function generateBackground() {
    const pool = suggestions.length ? suggestions : ["#040205"];
    const next = pool[(pool.indexOf(logo.iconBackground) + 1) % pool.length];
    update({ iconBackground: next });
  }

  async function save() {
    setSaving(true);
    try {
      await adminApi("/api/admin/settings", { method: "PATCH", body: { logo } });
      toast.success("Saved. The site, the favicon and the app icons use it now.");
      setDirty(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : "Couldn't save the logo.");
    } finally {
      setSaving(false);
    }
  }

  const svgFor = (animated: boolean) =>
    ringSvg({ variant: "mark", logo, animated, shape: logo.iconShape, background: pngBackground === "icon" ? logo.iconBackground : "none" });

  const shapeClass = { rounded: "rounded-[22%]", square: "rounded-none", circle: "rounded-full" }[logo.iconShape];
  const tile = (size: number) => (
    <span className={cn("logo-preview inline-flex items-center justify-center", shapeClass)} style={{ ...previewStyle("dark"), background: logo.iconBackground, width: size, height: size }}>
      <Logo size={size} variant="tile" />
    </span>
  );

  return (
    <div className="logo-studio pb-28">
      {/* The unsaved settings, for every logo inside the studio (the saved ones apply everywhere else). */}
      <style>{`.logo-studio{${vars.light}}.dark .logo-studio,.logo-studio .dark{${vars.dark}}.logo-studio .light{${vars.lightColors}}${logoPlaceCss(logo, ".logo-studio ")}`}</style>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <RingControls name="outer" ring={logo.outer} disabled={readOnly} onChange={(outer) => update({ outer })} />
          <RingControls name="inner" ring={logo.inner} disabled={readOnly} onChange={(inner) => update({ inner })} />

          <fieldset className="rounded-2xl border bg-panel/40 p-5">
            <legend className="sr-only">Look</legend>
            <h2 className="kicker">Look</h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="logo-glow" className="mb-1.5 flex justify-between text-sm font-medium">
                  <span>Glow</span>
                  <span className="font-mono text-xs text-subtle">{logo.glow ? `${Math.round(logo.glow * 100)}%` : "none"}</span>
                </label>
                <input id="logo-glow" type="range" min={0} max={1} step={0.05} value={logo.glow} disabled={readOnly} onChange={(e) => update({ glow: Number(e.target.value) })} className="w-full accent-[rgb(var(--accent))]" />
                <p className="mt-1 text-xs text-subtle">Every place glows this much, unless it has a glow of its own (By place, below).</p>
              </div>
            </div>
          </fieldset>

          <fieldset className="rounded-2xl border bg-panel/40 p-5">
            <legend className="sr-only">By place</legend>
            <h2 className="kicker">By place</h2>
            <p className="mt-1 text-xs text-subtle">
              How the logo moves in each place, and, if you like, a thickness or glow of its own there. <strong className="font-medium text-muted">Always</strong> turns by itself; <strong className="font-medium text-muted">On hover</strong> spins while the logo (or its link) is pointed at. Speed multiplies the rings&apos; own speeds. <strong className="font-medium text-muted">Apply to all places</strong> gives every place one place&apos;s settings. Point at a sample to try it. Visitors who ask their device for reduced motion always see it still.
            </p>
            <ul className="mt-2 divide-y">
              {LOGO_PLACES.map((place) => (
                <PlaceRow
                  key={place}
                  place={place}
                  style={logo.places[place]}
                  logo={logo}
                  disabled={readOnly}
                  onChange={(style) => update({ places: { ...logo.places, [place]: style } })}
                  onApplyAll={() => {
                    update({ places: applyPlaceToAll(logo.places, place) });
                    toast.success(`“${LOGO_PLACE_LABELS[place].replace(/ \(.*\)$/, "")}” settings now apply to every place. Save to keep them.`);
                  }}
                />
              ))}
            </ul>
          </fieldset>

          <fieldset className="rounded-2xl border bg-panel/40 p-5">
            <legend className="sr-only">Icons</legend>
            <h2 className="kicker">Icons</h2>
            <p className="mt-1 text-xs text-subtle">The browser tab, the phone&apos;s home screen and the installed app use this background and shape.</p>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="field-icon-background" className="mb-1.5 block text-sm font-medium">
                  Background
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <FieldInput field={{ name: "icon-background", label: "Icon background", type: "color" }} value={logo.iconBackground} disabled={readOnly} uploadsEnabled={false} onChange={(color) => update({ iconBackground: String(color).toUpperCase() })} />
                  <Button size="sm" variant="secondary" disabled={readOnly} onClick={generateBackground} title="Cycle through backgrounds that keep both rings readable">
                    <Shuffle size={14} aria-hidden="true" /> Generate
                  </Button>
                </div>
                {suggestions.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Suggested backgrounds">
                    {suggestions.map((color) => (
                      <button
                        key={color}
                        type="button"
                        disabled={readOnly}
                        onClick={() => update({ iconBackground: color })}
                        title={color}
                        aria-label={`Use ${color}`}
                        className={cn("size-7 rounded-md border", logo.iconBackground === color && "ring-2 ring-accent")}
                        style={{ background: color }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-warn">No suggested background keeps both of these ring colours readable.</p>
                )}
              </div>
              <Segmented
                label="Icon shape"
                value={logo.iconShape}
                disabled={readOnly}
                onChange={(iconShape) => update({ iconShape })}
                options={[
                  { value: "rounded", label: "Rounded" },
                  { value: "circle", label: "Circle" },
                  { value: "square", label: "Square" },
                ]}
              />
            </div>
          </fieldset>
        </div>

        {/* The preview stays in view while the controls scroll. */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="Preview">
          <div className="rounded-2xl border bg-panel/40 p-4">
            <Segmented label="Preview on" value={page} onChange={setPage} options={Object.entries(PREVIEW_PAGES).map(([value, p]) => ({ value: value as keyof typeof PREVIEW_PAGES, label: p.label }))} />
            <div
              className={cn("logo-preview mt-4 flex aspect-square items-center justify-center overflow-hidden", page === "icon" ? shapeClass : "rounded-xl")}
              style={{ ...previewStyle(page === "light" ? "light" : "dark"), background: PREVIEW_PAGES[page].background ?? logo.iconBackground }}
            >
              <Logo size={220} variant={page === "icon" ? "tile" : "mark"} title="Logo preview" />
            </div>
            <div className="mt-4 flex items-end justify-between gap-3">
              <div className="flex items-end gap-2" title="Browser tab, 16 and 32 px">
                {tile(16)}
                {tile(32)}
              </div>
              <div className="flex items-end gap-2" title="Home screen, 48 and 72 px">
                {tile(48)}
                {tile(72)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border bg-panel/40 p-4">
            <h2 className="kicker">Download</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <AdminSelect aria-label="PNG size" value={pngSize} onChange={(e) => setPngSize(e.target.value)}>
                <option value="512">512 px</option>
                <option value="1024">1024 px</option>
                <option value="2048">2048 px</option>
              </AdminSelect>
              <AdminSelect aria-label="Download background" value={pngBackground} onChange={(e) => setPngBackground(e.target.value as "transparent" | "icon")}>
                <option value="transparent">Transparent</option>
                <option value="icon">Icon background</option>
              </AdminSelect>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={async () => download(`horyezon-logo-${pngSize}.png`, await svgToPng(svgFor(false), Number(pngSize)))}>
                <Download size={14} aria-hidden="true" /> PNG
              </Button>
              <Button size="sm" variant="secondary" onClick={() => download("horyezon-logo.svg", new Blob([svgFor(false)], { type: "image/svg+xml" }))}>
                <Download size={14} aria-hidden="true" /> SVG
              </Button>
              <Button size="sm" variant="secondary" onClick={() => download("horyezon-logo-turning.svg", new Blob([svgFor(true)], { type: "image/svg+xml" }))}>
                <Download size={14} aria-hidden="true" /> Turning SVG
              </Button>
            </div>
            <p className="mt-2 text-xs text-subtle">Downloads use what&apos;s on screen, saved or not.</p>
          </div>
        </aside>
      </div>

      <div className="mt-6">
        <LogoActualPreview logo={logo} site={site} />
      </div>

      <div data-save-bar className="fixed inset-x-0 bottom-0 z-30 border-t bg-bg/90 backdrop-blur lg:left-60">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3 sm:px-8">
          <span className="font-mono text-xs text-subtle" aria-live="polite">
            {readOnly ? "Read-only until the database is connected" : dirty ? "● Unsaved changes" : "All changes saved"}
          </span>
          <Button variant="ghost" className="ml-auto" disabled={readOnly} onClick={() => update(DEFAULT_LOGO)} title="The built-in look: white and sky, 2× thick, the small logos spinning on hover">
            <Undo2 size={15} aria-hidden="true" /> Defaults
          </Button>
          <Button disabled={readOnly || saving || !dirty} onClick={save}>
            <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
