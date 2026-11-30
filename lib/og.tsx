/**
 * lib/og.tsx — the share cards (Open Graph images), drawn at build time.
 *
 * Used by app/opengraph-image.tsx (the site) and
 * app/(site)/work/[slug]/opengraph-image.tsx (each project). next/og renders
 * this JSX to a PNG with Satori, which understands flexbox and inline styles
 * only, and reads .ttf/.woff fonts (not .woff2), hence the Space Grotesk
 * files in public/fonts (from scriptovernovel.music, OFL).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { BRAND, RING, ringDasharray } from "@/lib/brand";

export const OG_SIZE = { width: 1200, height: 630 };

export async function ogFonts() {
  const dir = path.join(process.cwd(), "public/fonts");
  const [medium, bold] = await Promise.all([
    readFile(path.join(dir, "SpaceGrotesk-Medium.ttf")),
    readFile(path.join(dir, "SpaceGrotesk-Bold.ttf")),
  ]);
  return [
    { name: "Space Grotesk", data: medium, weight: 500 as const, style: "normal" as const },
    { name: "Space Grotesk", data: bold, weight: 700 as const, style: "normal" as const },
  ];
}

/** The ring, drawn as SVG (Satori renders inline SVG). */
function Ring({ size, accent = BRAND.sky }: { size: number; accent?: string }) {
  const { outer, inner } = RING.mark;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <g transform={`rotate(${RING.startDeg} 50 50)`}>
        <circle cx="50" cy="50" r={inner.r} stroke={accent} strokeWidth={inner.width} strokeDasharray={ringDasharray(inner.r)} />
        <circle cx="50" cy="50" r={outer.r} stroke={BRAND.white} strokeWidth={outer.width} strokeDasharray={ringDasharray(outer.r)} />
      </g>
    </svg>
  );
}

type CardProps = {
  kicker: string;
  title: string;
  subtitle: string;
  footer: string;
  /** A project's colour; the brand sky by default. */
  accent?: string;
};

export function OgCard({ kicker, title, subtitle, footer, accent = BRAND.sky }: CardProps) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: BRAND.black,
        backgroundImage: `radial-gradient(circle at 85% 20%, ${accent}33, transparent 55%)`,
        fontFamily: "Space Grotesk",
        color: "#F4F4F6",
        padding: "72px 80px",
      }}
    >
      {/* The ring, large and off to the right, cropped by the edge. */}
      <div style={{ position: "absolute", right: -120, top: -40, display: "flex", opacity: 0.9 }}>
        <Ring size={560} accent={accent} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%" }}>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 760 }}>
          <div style={{ fontSize: 24, fontWeight: 500, letterSpacing: 6, color: "#A3A3AD", textTransform: "uppercase" }}>
            {kicker}
          </div>
          <div style={{ marginTop: 28, fontSize: title.length > 22 ? 72 : 88, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>
            {title}
          </div>
          <div style={{ marginTop: 24, fontSize: 34, fontWeight: 500, color: "#C9C9D1", lineHeight: 1.3 }}>{subtitle}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: 24, fontWeight: 500, color: "#A3A3AD" }}>
          <div style={{ width: 12, height: 12, borderRadius: 12, backgroundColor: accent, marginRight: 14 }} />
          {footer}
        </div>
      </div>
    </div>
  );
}
