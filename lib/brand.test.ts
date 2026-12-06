import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOGO,
  HOVERLESS_PLACES,
  LOGO_PLACES,
  PLACE_SPEEDS,
  RING,
  SPEED_MAX,
  THICKNESS_MAX,
  applyPlaceToAll,
  logoCssVars,
  logoPlaceCss,
  logoStyleTag,
  placeThickness,
  ringDasharray,
  ringGeometry,
  ringSvg,
  type LogoStyle,
  type PlaceStyle,
} from "./brand";

describe("ring geometry", () => {
  it("the break pattern covers exactly one full turn", () => {
    expect(RING.patternDeg.reduce((sum, deg) => sum + deg, 0)).toBe(360);
  });

  it("dash lengths add up to the circle's circumference at any radius", () => {
    for (const radius of [RING.mark.outer.r, RING.mark.inner.r, RING.tile.outer.r, 10]) {
      const total = ringDasharray(radius)
        .split(" ")
        .reduce((sum, part) => sum + Number(part), 0);
      expect(total).toBeCloseTo(2 * Math.PI * radius, 1);
    }
  });

  it("the inner band reaches under the outer band (no seam)", () => {
    for (const variant of ["mark", "tile"] as const) {
      const { outer, inner } = RING[variant];
      const innerOuterEdge = inner.r + inner.width / 2;
      const outerInnerEdge = outer.r - outer.width / 2;
      expect(innerOuterEdge).toBeGreaterThan(outerInnerEdge);
    }
  });

  it("builds a standalone SVG without pathLength (librsvg ignores it)", () => {
    const svg = ringSvg();
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).not.toContain("pathLength");
    expect(svg).toContain('rx="22"');
    expect(ringSvg({ background: "none" })).not.toContain("<rect");
  });
});

describe("the two-ring logo (Admin → Logo)", () => {
  const custom: LogoStyle = {
    ...DEFAULT_LOGO,
    outer: { color: "#FFD166", seconds: 30, direction: "ccw", thickness: 1 },
    inner: { color: "#06D6A0", seconds: 0, direction: "cw", thickness: 1 },
    glow: 0.5,
    iconBackground: "#0B1020",
    iconShape: "circle",
  };

  it("draws each ring in its own colour and group, on the chosen shape", () => {
    const svg = ringSvg({ logo: custom, background: custom.iconBackground, shape: "circle" });
    expect(svg).toContain('stroke="#FFD166"');
    expect(svg).toContain('stroke="#06D6A0"');
    expect(svg).toContain('class="ring-outer"');
    expect(svg).toContain('<circle cx="50" cy="50" r="50" fill="#0B1020"/>');
    expect(svg).toContain('filter="url(#glow)"');
  });

  it("keeps the turning in an animated SVG: each ring its way, a still ring not at all", () => {
    const svg = ringSvg({ logo: custom, animated: true, background: "none" });
    expect(svg).toContain("@keyframes ring-outer{to{transform:rotate(-360deg)}}");
    expect(svg).toContain("ring-outer 30s linear infinite");
    expect(svg).not.toContain("@keyframes ring-inner"); // 0 seconds = still
    expect(ringSvg({ logo: custom })).not.toContain("@keyframes");
  });

  it("turns the settings into CSS custom properties, light-safe", () => {
    const { light, dark } = logoCssVars(DEFAULT_LOGO);
    // White vanishes on the light page: the outer ring takes the theme's ink there.
    expect(light).toContain("--logo-outer:rgb(var(--fg))");
    expect(dark).toContain("--logo-outer:#FFFFFF");
    expect(light).toContain("--logo-inner:#7AD6FA"); // the sky shows on paper, so it stays
    expect(light).toContain("--logo-outer-dir:normal");
    expect(light).toContain("--logo-inner-dir:reverse");
    expect(light).toContain("--logo-filter:none");

    const still = logoCssVars({ ...custom, inner: { ...custom.inner, seconds: 0 } }).light;
    expect(still).toContain("--logo-inner-anim:none");
    expect(still).toContain("--logo-filter:drop-shadow(");
    expect(logoStyleTag(DEFAULT_LOGO)).toMatch(/^:root\{.*\}\.dark\{.*?\}\.light\{--logo-outer:rgb\(var\(--fg\)\);--logo-inner:#7AD6FA\}\.logo\[data-place/);
  });

  it("keeps the original geometry at thickness 1, and the outer edge put at any thickness", () => {
    for (const variant of ["mark", "tile"] as const) {
      expect(ringGeometry(variant)).toEqual({ outer: { ...RING[variant].outer }, inner: { r: expect.closeTo(RING[variant].inner.r, 6), width: RING[variant].inner.width } });
      const edge = RING[variant].outer.r + RING[variant].outer.width / 2;
      for (const [o, i] of [[0.4, THICKNESS_MAX], [THICKNESS_MAX, 0.4], [2, 2], [THICKNESS_MAX, THICKNESS_MAX]]) {
        const g = ringGeometry(variant, o, i);
        expect(g.outer.r + g.outer.width / 2).toBeCloseTo(edge, 6);
        expect(g.outer.width).toBeCloseTo(RING[variant].outer.width * o, 6);
        // The inner band still reaches just under the outer one: no gap, no seam.
        expect(g.inner.r + g.inner.width / 2).toBeGreaterThan(g.outer.r - g.outer.width / 2);
        expect(g.inner.r - g.inner.width / 2).toBeGreaterThan(0);
      }
    }
    const thick = logoCssVars({ ...DEFAULT_LOGO, outer: { ...DEFAULT_LOGO.outer, thickness: 2 } }).light;
    expect(thick).toMatch(/--logo-mark-outer-k:0\.9\d+/); // the band's centre moves in
    const original = { ...DEFAULT_LOGO, outer: { ...DEFAULT_LOGO.outer, thickness: 1 }, inner: { ...DEFAULT_LOGO.inner, thickness: 1 } };
    expect(logoCssVars(original).light).toContain("--logo-mark-outer-k:1;");
  });

  it("ships bolder than the original hairline (v1.4)", () => {
    expect(DEFAULT_LOGO.outer.thickness).toBe(2);
    expect(DEFAULT_LOGO.inner.thickness).toBe(2);
  });

  const place = (trigger: PlaceStyle["trigger"], speed: number, own: Partial<PlaceStyle> = {}): PlaceStyle => ({ trigger, speed, thickness: null, glow: null, ...own });

  it("moves each place its own way: still, always, or on hover at its speed", () => {
    const css = logoPlaceCss({
      ...DEFAULT_LOGO,
      places: {
        hero: place("always", 2),
        header: place("hover", 4),
        footer: place("still", 1),
        admin: place("hover", 1),
        museum: place("always", 1),
        maintenance: place("always", 4),
      },
    });
    expect(css).toContain('.logo[data-place="hero"] .logo-ring-outer{animation:ring-turn 30s linear infinite normal}'); // 60s ÷ 2
    expect(css).toContain('.logo[data-place="hero"] .logo-ring-inner{animation:ring-turn 22.5s linear infinite reverse}');
    expect(css).toContain('.logo[data-place="header"] .logo-ring-outer{animation:ring-turn 15s linear infinite normal;animation-play-state:paused}');
    expect(css).toContain(':is(a,button):is(:hover,:focus-visible) .logo[data-place="header"] .logo-ring');
    expect(css).toContain('.logo[data-place="footer"] .logo-ring{animation:none}');
    expect(logoPlaceCss(DEFAULT_LOGO, ".studio ")).toContain('.studio .logo[data-place="hero"]');
  });

  it("spins the small logos on hover fast enough to see (v1.4): a turn in 4 s and 3 s", () => {
    const css = logoPlaceCss(DEFAULT_LOGO);
    expect(css).toContain('.logo[data-place="header"] .logo-ring-outer{animation:ring-turn 4s linear infinite normal;animation-play-state:paused}');
    expect(css).toContain('.logo[data-place="header"] .logo-ring-inner{animation:ring-turn 3s linear infinite reverse;animation-play-state:paused}');
    expect(PLACE_SPEEDS[PLACE_SPEEDS.length - 1]).toBe(SPEED_MAX);
  });

  it("gives a place its own thickness and glow, and leaves the others on the shared ones", () => {
    const logo: LogoStyle = { ...DEFAULT_LOGO, places: { ...DEFAULT_LOGO.places, footer: place("hover", 15, { thickness: 3, glow: 0.5 }) } };
    const css = logoPlaceCss(logo);
    const footer = css.match(/\.logo\[data-place="footer"\]\{([^}]*)\}/)?.[1] ?? "";
    expect(footer).toContain("--logo-mark-outer-k:");
    expect(footer).toContain("--logo-tile-inner-w:");
    expect(footer).toContain("--logo-filter:drop-shadow(0 0 3.0px #7AD6FA");
    expect(css).not.toMatch(/\.logo\[data-place="header"\]\{/); // the header has none of its own
    // The maintenance page glows by default.
    expect(logoPlaceCss(DEFAULT_LOGO)).toMatch(/\.logo\[data-place="maintenance"\]\{--logo-filter:drop-shadow\(/);
    // In the studio, a place with none of its own takes the unsaved shared ones back over the saved rule.
    const studio = logoPlaceCss(DEFAULT_LOGO, ".studio ");
    expect(studio).toMatch(/\.studio \.logo\[data-place="header"\]\{--logo-mark-outer-k:inherit;.*--logo-filter:inherit\}/);
    expect(logoPlaceCss(DEFAULT_LOGO)).not.toContain("inherit");
    expect(placeThickness(logo, "footer")).toEqual({ outer: 3, inner: 3 });
    expect(placeThickness(logo, "hero")).toEqual({ outer: 2, inner: 2 });
  });

  it("applies one place's settings to all, keeping hover off the places nothing can point at", () => {
    const places = applyPlaceToAll({ ...DEFAULT_LOGO.places, header: place("hover", 20, { thickness: 2.5, glow: 0.3 }) }, "header");
    for (const name of LOGO_PLACES) {
      expect(places[name]).toEqual(place(HOVERLESS_PLACES.includes(name) ? "always" : "hover", 20, { thickness: 2.5, glow: 0.3 }));
    }
    expect(applyPlaceToAll(DEFAULT_LOGO.places, "hero").maintenance).toEqual(DEFAULT_LOGO.places.hero);
  });
});

