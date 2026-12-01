/**
 * components/brand/Logo.tsx — the Horyezon ring as a React component.
 *
 * Two rings since v0.9: the outer band and the inner band each sit in their
 * own <g>, so each can turn at its own speed and in its own direction. Their
 * colours, speeds, thickness and glow are CSS custom properties, and how the
 * logos in each place move are CSS rules, all set by the root layout from
 * Admin → Logo (lib/brand.ts → logoStyleTag). So this component takes no
 * settings and works the same on the server and in the browser.
 *
 *   <Logo size={26} place="header" />  moves as Admin → Logo says the header's does
 *   <Logo size={48} />                  no place: always still
 *   <Logo variant="tile" />             on its icon background (icons, previews)
 *
 * Inside each ring: a group (.logo-band) that scales the original circle to
 * the chosen thickness's radius (--logo-…-k; the stroke is pre-divided,
 * --logo-…-w), then the original break, then the circle. Every colour, width
 * and scale is a class rule in app/globals.css rather than an inline style,
 * so a page with several logos doesn't repeat them. The turning is CSS too,
 * so it costs no JavaScript, and it stops for visitors who ask for reduced
 * motion.
 */
import type { LogoPlace } from "@/lib/brand";
import { RING, ringDasharray } from "@/lib/ring";
import { cn } from "@/lib/utils";

type LogoProps = {
  /** Width and height in CSS pixels. */
  size?: number;
  /** "mark": just the ring. "tile": the ring on its icon background (thicker bands). */
  variant?: "mark" | "tile";
  /** Where this logo is: Admin → Logo sets each place's movement (still, always, on hover). */
  place?: LogoPlace;
  /** Accessible name. Leave it out when the logo sits next to the written name. */
  title?: string;
  className?: string;
};

export function Logo({ size = 32, variant = "mark", place, title, className }: LogoProps) {
  const base = RING[variant];
  const band = (name: "outer" | "inner") => (
    <g className={`logo-ring logo-ring-${name}`}>
      <g className="logo-band">
        <g transform={`rotate(${RING.startDeg} 50 50)`}>
          <circle cx="50" cy="50" r={base[name].r} strokeDasharray={ringDasharray(base[name].r)} />
        </g>
      </g>
    </g>
  );

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      strokeLinecap="butt"
      className={cn("logo shrink-0", `logo-${variant}`, className)}
      data-place={place}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      {variant === "tile" ? <rect width="100" height="100" rx="22" /> : null}
      {/* Inner band first: the outer one is drawn over their overlap, so no seam shows. */}
      {band("inner")}
      {band("outer")}
    </svg>
  );
}
