/**
 * components/brand/Logo.tsx — the Horyezon ring as a React component.
 *
 * The geometry (radii, band widths, where the break sits) lives in
 * lib/brand.ts, which also documents how it was measured off the original.
 *
 *   <Logo size={32} />                 the ring, themed: white band on dark, ink on light
 *   <Logo size={128} spin title="…" /> turns once a minute (stops for reduced motion)
 *   <Logo variant="tile" />            on the logo's black rounded square (icons)
 */
import { BRAND, RING, ringDasharray } from "@/lib/brand";
import { cn } from "@/lib/utils";

type LogoProps = {
  /** Width and height in CSS pixels. */
  size?: number;
  /** "mark": just the ring, themed. "tile": the ring on its black square. */
  variant?: "mark" | "tile";
  /** Turn slowly, once a minute. */
  spin?: boolean;
  /** Accessible name. Leave it out when the logo sits next to the written name. */
  title?: string;
  className?: string;
};

export function Logo({ size = 32, variant = "mark", spin = false, title, className }: LogoProps) {
  const tile = variant === "tile";
  const { outer, inner } = RING[variant];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      {tile ? <rect width="100" height="100" rx="22" fill={BRAND.black} /> : null}
      {/* The outer <g> turns (CSS); the inner one starts the dash pattern at the break. */}
      <g className={cn(spin && "animate-ring-turn")} style={{ transformOrigin: "50px 50px" }}>
        <g transform={`rotate(${RING.startDeg} 50 50)`} strokeLinecap="butt">
          {/* Inner band first: the outer one is drawn over their overlap, so no seam shows. */}
          <circle
            cx="50"
            cy="50"
            r={inner.r}
            strokeWidth={inner.width}
            strokeDasharray={ringDasharray(inner.r)}
            stroke={BRAND.sky}
          />
          <circle
            cx="50"
            cy="50"
            r={outer.r}
            strokeWidth={outer.width}
            strokeDasharray={ringDasharray(outer.r)}
            // Themed as a mark (white on dark, ink on light); always white on the black tile.
            className={tile ? undefined : "stroke-fg"}
            stroke={tile ? BRAND.white : undefined}
          />
        </g>
      </g>
    </svg>
  );
}
