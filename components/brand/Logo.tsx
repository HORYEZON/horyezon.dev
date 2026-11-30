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
 * Inside each ring: a group that scales the original circle to the chosen
 * thickness's radius (--logo-…-k; the stroke is pre-divided, --logo-…-w), then
 * the original break, then the circle. The turning itself is CSS
 * (app/globals.css, ".logo-ring"), so it costs no JavaScript, and it stops
 * for visitors who ask for reduced motion.
 */
import { RING, ringDasharray, type LogoPlace } from "@/lib/brand";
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
  const band = (name: "outer" | "inner", stroke: string) => (
    <g className={`logo-ring logo-ring-${name}`}>
      <g style={{ transform: `scale(var(--logo-${variant}-${name}-k, 1))`, transformOrigin: "50px 50px" }}>
        <g transform={`rotate(${RING.startDeg} 50 50)`}>
          <circle
            cx="50"
            cy="50"
            r={base[name].r}
            strokeDasharray={ringDasharray(base[name].r)}
            style={{ stroke, strokeWidth: `var(--logo-${variant}-${name}-w, ${base[name].width})` }}
          />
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
      className={cn("logo shrink-0", className)}
      data-place={place}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      {variant === "tile" ? <rect width="100" height="100" rx="22" style={{ fill: "var(--logo-bg, #040205)" }} /> : null}
      {/* Inner band first: the outer one is drawn over their overlap, so no seam shows. */}
      {band("inner", "var(--logo-inner, #7AD6FA)")}
      {band("outer", "var(--logo-outer, rgb(var(--fg)))")}
    </svg>
  );
}
