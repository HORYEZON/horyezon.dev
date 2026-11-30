/**
 * lib/brand.ts — the Horyezon ring's geometry and colours, in one place.
 *
 * Used by the React logo (components/brand/Logo.tsx), the icons drawn at
 * request time (lib/brand-image.tsx), the share cards, the Museum Room and the
 * admin's Logo Studio. No JSX, no server code and no "@/" imports, so the
 * browser and plain Node scripts can import it too.
 *
 * Since v0.9 the two bands are separate rings that can each turn, and their
 * colours, speeds and the rest come from the site settings (Admin → Logo):
 * see LogoStyle and DEFAULT_LOGO below.
 *
 * The original (public/brand/horyezon-logo.jpg) is two touching bands, white
 * outside and sky inside, broken at about 7 o'clock by two short dashes.
 * Measured off the 1080px JPG and scaled into a 100 × 100 box:
 *
 *   outer band   centre radius 44.6, width 2.9
 *   inner band   centre radius 41.7, width 2.7
 *   the break    from 111.5° to 138.5°, clockwise from 3 o'clock
 *
 * The break, written in degrees, starting where the ring picks up again:
 *
 *   333° ring · 4.5° gap · 6° dash · 6° gap · 6° dash · 4.5° gap  (= 360°)
 *
 * An SVG circle's stroke starts at 3 o'clock and runs clockwise, so each
 * circle is rotated by 138.5° to start the pattern at the end of the break.
 * The degrees are turned into lengths per radius (ringDasharray) rather than
 * relying on `pathLength`, which some SVG renderers (librsvg, used by sharp)
 * ignore.
 */

import { contrast } from "./color";

export const BRAND = {
  black: "#040205", // the logo's background; also the dark theme's page colour
  white: "#FFFFFF",
  sky: "#7AD6FA",
} as const;

export const RING = {
  /** Dash pattern in degrees (see above). */
  patternDeg: [333, 4.5, 6, 6, 6, 4.5],
  /** Rotation that starts the pattern at the end of the break. */
  startDeg: 138.5,
  /**
   * True to the original: thin bands, for sizes of 48px and up. The inner band
   * reaches 0.25 units under the outer one, which is drawn on top: two strokes
   * that only touch leave a dark anti-aliasing seam between them.
   */
  mark: { outer: { r: 44.6, width: 2.9 }, inner: { r: 41.85, width: 3.1 } },
  /** On the black tile, with thicker bands so the ring survives at 16–32px. */
  tile: { outer: { r: 35.5, width: 5 }, inner: { r: 30.8, width: 4.9 } },
} as const;

/** The break pattern as stroke-dasharray lengths for a circle of this radius. */
export function ringDasharray(radius: number): string {
  const unit = (2 * Math.PI * radius) / 360; // one degree of arc, in SVG units
  return RING.patternDeg.map((deg) => (deg * unit).toFixed(3)).join(" ");
}

// ─── The logo's settings (Admin → Logo) ──────────────────────────────────────

/** One ring's look and movement. */
export type RingStyle = {
  color: string;
  /** Seconds per full turn. 0 = still. */
  seconds: number;
  direction: "cw" | "ccw";
  /** Band width as a multiple of the original's (0.4–2.5). The logo's outer edge never moves. */
  thickness: number;
};

/** Every place a logo appears, each with its own movement. */
export const LOGO_PLACES = ["hero", "header", "footer", "admin", "museum"] as const;
export type LogoPlace = (typeof LOGO_PLACES)[number];

export const LOGO_PLACE_LABELS: Record<LogoPlace, string> = {
  hero: "Home page (the big logo)",
  header: "Site header",
  footer: "Site footer",
  admin: "Admin sidebar",
  museum: "Museum Room (the ceiling ring and the poster)",
};

/** still: never turns · always: turns by itself · hover: turns while pointed at (or its link is). */
export type PlaceMotion = { trigger: "still" | "always" | "hover"; speed: number };

/** The "logo" section of the site settings (lib/content/site.ts validates it). */
export type LogoStyle = {
  outer: RingStyle;
  inner: RingStyle;
  /** A soft glow in the inner ring's colour, 0 (none) to 1. */
  glow: number;
  /** How the rings move in each place; `speed` multiplies the rings' own speeds (0.25–4). */
  places: Record<LogoPlace, PlaceMotion>;
  /** Behind the ring on app icons, the favicon and downloads. */
  iconBackground: string;
  iconShape: "rounded" | "square" | "circle";
};

/** The original: white outside, sky inside, the two turning against each other. */
export const DEFAULT_LOGO: LogoStyle = {
  outer: { color: BRAND.white, seconds: 60, direction: "cw", thickness: 1 },
  inner: { color: BRAND.sky, seconds: 45, direction: "ccw", thickness: 1 },
  glow: 0,
  places: {
    hero: { trigger: "always", speed: 1 },
    // The small logos turn quickly while pointed at: alive, but never busy.
    header: { trigger: "hover", speed: 4 },
    footer: { trigger: "hover", speed: 4 },
    admin: { trigger: "hover", speed: 4 },
    museum: { trigger: "always", speed: 1 },
  },
  iconBackground: BRAND.black,
  iconShape: "rounded",
};

/**
 * The two bands' radii and widths for a thickness. The outer edge stays where
 * the original has it, the outer band grows inward, and the inner band sits
 * just inside it, reaching the same small distance under it as the original
 * (so no seam shows). Thickness 1 gives exactly RING[variant].
 */
export function ringGeometry(variant: "mark" | "tile", outerThickness = 1, innerThickness = 1) {
  const base = RING[variant];
  const edge = base.outer.r + base.outer.width / 2;
  const overlap = base.inner.r + base.inner.width / 2 - (base.outer.r - base.outer.width / 2);
  const outerWidth = base.outer.width * outerThickness;
  const innerWidth = base.inner.width * innerThickness;
  return {
    outer: { r: edge - outerWidth / 2, width: outerWidth },
    inner: { r: edge - outerWidth - innerWidth / 2 + overlap, width: innerWidth },
  };
}

/** The light theme's page colour (app/globals.css --bg). */
const LIGHT_PAGE = "#FAFAFB";

/**
 * A ring colour for the light theme: kept when it shows on the light page,
 * else the theme's ink (so the white outer band turns dark, as it always has).
 */
function onLightPage(color: string): string {
  return contrast(color, LIGHT_PAGE) >= 1.5 ? color : "rgb(var(--fg))";
}

const round = (n: number) => Number(n.toFixed(4));

/**
 * The thickness as CSS: <Logo> draws the original radii and scales each band's
 * group to its new radius (k), with the stroke set so that, scaled, it comes
 * out at the new width (w). The dashes scale with the circle, so the break
 * stays the same angle.
 */
function thicknessVars(logo: LogoStyle): string[] {
  return (["mark", "tile"] as const).flatMap((variant) => {
    const geometry = ringGeometry(variant, logo.outer.thickness, logo.inner.thickness);
    return (["outer", "inner"] as const).flatMap((ring) => {
      const k = geometry[ring].r / RING[variant][ring].r;
      return [`--logo-${variant}-${ring}-k:${round(k)}`, `--logo-${variant}-${ring}-w:${round(geometry[ring].width / k)}`];
    });
  });
}

function ringVars(name: "outer" | "inner", ring: RingStyle): string[] {
  return [
    `--logo-${name}-anim:${ring.seconds > 0 ? "ring-turn" : "none"}`,
    `--logo-${name}-turn:${Math.max(ring.seconds, 1)}s`,
    `--logo-${name}-dir:${ring.direction === "cw" ? "normal" : "reverse"}`,
  ];
}

/**
 * The logo's settings as CSS custom properties. The root layout puts them in
 * <head>, so every <Logo> (server or client) follows the admin without props;
 * the Logo Studio sets the same properties on its preview.
 */
export function logoCssVars(logo: LogoStyle): { light: string; dark: string } {
  const glow = logo.glow > 0 ? `drop-shadow(0 0 ${(logo.glow * 6).toFixed(1)}px ${logo.inner.color}${Math.round(80 + logo.glow * 120).toString(16)})` : "none";
  const shared = [...ringVars("outer", logo.outer), ...ringVars("inner", logo.inner), ...thicknessVars(logo), `--logo-filter:${glow}`, `--logo-bg:${logo.iconBackground}`];
  return {
    light: [`--logo-outer:${onLightPage(logo.outer.color)}`, `--logo-inner:${onLightPage(logo.inner.color)}`, ...shared].join(";"),
    dark: [`--logo-outer:${logo.outer.color}`, `--logo-inner:${logo.inner.color}`].join(";"),
  };
}

/**
 * How each place's logos move, as CSS rules (`.logo[data-place=…]`). `scope`
 * prefixes every rule: the Logo Studio shows unsaved settings with it.
 * "hover" starts paused and runs while the logo, or the link or button it's
 * in, is pointed at or focused with the keyboard.
 */
export function logoPlaceCss(logo: LogoStyle, scope = ""): string {
  return LOGO_PLACES.map((place) => {
    const { trigger, speed } = logo.places[place];
    const logoSel = `${scope}.logo[data-place="${place}"]`;
    if (trigger === "still") return `${logoSel} .logo-ring{animation:none}`;
    const ring = (name: "outer" | "inner", style: RingStyle) =>
      style.seconds
        ? `${logoSel} .logo-ring-${name}{animation:ring-turn ${round(style.seconds / speed)}s linear infinite ${style.direction === "cw" ? "normal" : "reverse"}${trigger === "hover" ? ";animation-play-state:paused" : ""}}`
        : `${logoSel} .logo-ring-${name}{animation:none}`;
    const hover =
      trigger === "hover"
        ? `${scope}:is(a,button):is(:hover,:focus-visible) .logo[data-place="${place}"] .logo-ring,${logoSel}:hover .logo-ring{animation-play-state:running}`
        : "";
    return ring("outer", logo.outer) + ring("inner", logo.inner) + hover;
  }).join("");
}

/** The <style> the root layout puts in <head>. */
export function logoStyleTag(logo: LogoStyle): string {
  const { light, dark } = logoCssVars(logo);
  return `:root{${light}}.dark{${dark}}${logoPlaceCss(logo)}`;
}

// ─── The ring as an image ────────────────────────────────────────────────────

type RingSvgOptions = {
  /** "tile": thicker bands, for icons down to 16px. "mark": true to the original. */
  variant?: "tile" | "mark";
  /** What's behind the ring: a colour, or "none" (transparent). */
  background?: string;
  shape?: LogoStyle["iconShape"];
  logo?: LogoStyle;
  /** Keep the turning (an animated SVG, for downloads). */
  animated?: boolean;
};

function backgroundShape(shape: LogoStyle["iconShape"], fill: string): string {
  if (shape === "circle") return `<circle cx="50" cy="50" r="50" fill="${fill}"/>`;
  return `<rect width="100" height="100"${shape === "rounded" ? ' rx="22"' : ""} fill="${fill}"/>`;
}

function ringAnimation(name: string, ring: RingStyle): string {
  if (!ring.seconds) return "";
  const to = ring.direction === "cw" ? 360 : -360;
  return `.${name}{transform-origin:50px 50px;animation:${name} ${ring.seconds}s linear infinite}@keyframes ${name}{to{transform:rotate(${to}deg)}}`;
}

/**
 * The ring as a standalone SVG document: for the icons, the share cards and
 * the Logo Studio's downloads. Each ring has its own group, so each can turn.
 */
export function ringSvg({ variant = "tile", background = BRAND.black, shape = "rounded", logo = DEFAULT_LOGO, animated = false }: RingSvgOptions = {}): string {
  const { outer, inner } = ringGeometry(variant, logo.outer.thickness, logo.inner.thickness);
  const circle = (ring: { r: number; width: number }, color: string) =>
    `<circle cx="50" cy="50" r="${ring.r}" stroke="${color}" stroke-width="${ring.width}" stroke-dasharray="${ringDasharray(ring.r)}"/>`;
  const glow = logo.glow > 0;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`,
    animated ? `<style>${ringAnimation("ring-outer", logo.outer)}${ringAnimation("ring-inner", logo.inner)}</style>` : "",
    glow ? `<defs><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${(logo.glow * 2.5).toFixed(2)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` : "",
    background === "none" ? "" : backgroundShape(shape, background),
    `<g fill="none" stroke-linecap="butt"${glow ? ' filter="url(#glow)"' : ""}>`,
    // Inner band first: the outer one is drawn over the overlap (see RING.mark).
    `<g class="ring-inner"><g transform="rotate(${RING.startDeg} 50 50)">${circle(inner, logo.inner.color)}</g></g>`,
    `<g class="ring-outer"><g transform="rotate(${RING.startDeg} 50 50)">${circle(outer, logo.outer.color)}</g></g>`,
    `</g>`,
    `</svg>`,
  ].join("");
}
