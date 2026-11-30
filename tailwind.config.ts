/**
 * tailwind.config.ts — Tailwind setup.
 *
 * Every colour is a CSS variable from app/globals.css, so the light and dark
 * themes are two sets of values, not two sets of classes. Colours are stored as
 * space-separated RGB channels ("4 2 5"), which lets Tailwind add opacity:
 * `bg-fg/5`, `text-accent/80`.
 *
 * Dark mode is the `dark` class on <html>, set before first paint by the
 * script in app/layout.tsx.
 */
import type { Config } from "tailwindcss";

/** `rgb(var(--name) / <alpha-value>)`: a theme colour that accepts `/opacity`. */
const themed = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "./content/**/*.ts",
  ],
  theme: {
    extend: {
      colors: {
        bg: themed("bg"), // page background (the logo's black in dark mode)
        panel: themed("panel"), // cards and panels, one step up from bg
        raised: themed("raised"), // hover and pressed surfaces
        fg: themed("fg"), // main text
        muted: themed("muted"), // secondary text
        subtle: themed("subtle"), // tertiary text, still ≥ 4.5:1 on bg
        accent: themed("accent"), // the logo's sky blue, for marks and fills
        "accent-text": themed("accent-text"), // the accent when it's text (darker in light mode)
        ok: themed("ok"),
        warn: themed("warn"),
        down: themed("down"),
        line: "var(--line)", // 1px dividers and borders
        "line-strong": "var(--line-strong)",
      },
      borderColor: {
        DEFAULT: "var(--line)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      maxWidth: {
        page: "72rem",
      },
      letterSpacing: {
        display: "-0.045em", // big headings: tight, as in Geist
      },
      keyframes: {
        "ring-turn": { to: { transform: "rotate(360deg)" } },
        "status-ping": {
          "0%": { transform: "scale(1)", opacity: "0.55" },
          "80%, 100%": { transform: "scale(2.6)", opacity: "0" },
        },
        caret: { "0%, 49%": { opacity: "1" }, "50%, 100%": { opacity: "0" } },
      },
      animation: {
        "ring-turn": "ring-turn 60s linear infinite",
        "status-ping": "status-ping 2.2s cubic-bezier(0, 0, 0.2, 1) infinite",
        caret: "caret 1.1s steps(1) infinite",
      },
    },
  },
  plugins: [],
};

export default config;
