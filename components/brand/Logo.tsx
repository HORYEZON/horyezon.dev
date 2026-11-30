/**
 * components/brand/Logo.tsx — the Horyezon ring as a React component.
 *
 * Two rings since v0.9: the outer band and the inner band each sit in their
 * own <g>, so each can turn at its own speed and in its own direction. Their
 * colours, speeds and glow are CSS custom properties that the root layout
 * sets from Admin → Logo (lib/brand.ts → logoStyleTag), so this component
 * takes no settings and works the same on the server and in the browser.
 * The geometry (radii, band widths, the break) lives in lib/brand.ts.
 *
 *   <Logo size={32} />                 the ring, as still as Admin → Logo says
 *   <Logo size={128} spin title="…" /> turns (unless Admin → Logo says "nowhere")
 *   <Logo variant="tile" />            on its icon background (icons, previews)
 *
 * The turning itself is CSS (app/globals.css, ".logo-ring"), so it costs no
 * JavaScript, and it stops for visitors who ask for reduced motion.
 */
import { RING, ringDasharray } from "@/lib/brand";
import { cn } from "@/lib/utils";

type LogoProps = {
  /** Width and height in CSS pixels. */
  size?: number;
  /** "mark": just the ring. "tile": the ring on its icon background (thicker bands). */
  variant?: "mark" | "tile";
  /** Let the rings turn here (the home hero). Admin → Logo can turn every logo, or none. */
  spin?: boolean;
  /** Accessible name. Leave it out when the logo sits next to the written name. */
  title?: string;
  className?: string;
};

export function Logo({ size = 32, variant = "mark", spin = false, title, className }: LogoProps) {
  const { outer, inner } = RING[variant];
  const ring = (band: { r: number; width: number }, stroke: string) => (
    <g transform={`rotate(${RING.startDeg} 50 50)`}>
      <circle cx="50" cy="50" r={band.r} strokeWidth={band.width} strokeDasharray={ringDasharray(band.r)} style={{ stroke }} />
    </g>
  );

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      strokeLinecap="butt"
      className={cn("logo shrink-0", spin && "logo-spin", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      {variant === "tile" ? <rect width="100" height="100" rx="22" style={{ fill: "var(--logo-bg, #040205)" }} /> : null}
      {/* Inner band first: the outer one is drawn over their overlap, so no seam shows. */}
      <g className="logo-ring logo-ring-inner">{ring(inner, "var(--logo-inner, #7AD6FA)")}</g>
      <g className="logo-ring logo-ring-outer">{ring(outer, "var(--logo-outer, rgb(var(--fg)))")}</g>
    </svg>
  );
}
