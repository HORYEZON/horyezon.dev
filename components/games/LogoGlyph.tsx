/**
 * components/games/LogoGlyph.tsx — one tech logo, drawn from its Simple Icons
 * path (a 24 × 24 box), for Guess the Logo and Where Does It Belong?.
 *
 *   colour  the brand's colour, on a light tile so dark logos still show
 *   plain   the page's text colour
 *   part    plain, enlarged on one corner (`part` picks which)
 */
import { cn } from "@/lib/utils";

/** The credit the logo games show (lib/games/logos.ts says the same). */
export const LOGO_CREDIT = "Logos: Simple Icons (CC0). The logos and names are trademarks of their owners.";

type LogoGlyphProps = {
  path: string;
  hex: string;
  look?: "colour" | "plain" | "part";
  /** Which corner "part" shows (0–3). */
  part?: number;
  size?: number;
  label?: string;
  className?: string;
};

const CORNERS = ["0% 0%", "100% 0%", "0% 100%", "100% 100%"];

export function LogoGlyph({ path, hex, look = "colour", part = 0, size = 96, label, className }: LogoGlyphProps) {
  const colour = look === "colour";
  return (
    <span
      className={cn("inline-flex items-center justify-center overflow-hidden rounded-2xl", colour ? "bg-[#f4f4f6]" : "bg-raised", className)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 24 24"
        width={size * 0.62}
        height={size * 0.62}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        style={look === "part" ? { transform: "scale(2.3)", transformOrigin: CORNERS[part % 4] } : undefined}
      >
        <path d={path} fill={colour ? hex : "currentColor"} />
      </svg>
    </span>
  );
}
