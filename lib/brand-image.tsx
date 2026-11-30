/**
 * lib/brand-image.tsx — the logo as a picture: app icons, the favicon and the
 * ring on the share cards, all drawn at request time from Admin → Logo.
 *
 * Rendered by next/og (Satori), which draws inline SVG but not CSS animation
 * or filters, so these are the still rings without the glow. Before v0.9 the
 * icons were PNG files written by a script; now changing a colour in the
 * admin changes them too.
 *
 * Used by app/icon.tsx, app/apple-icon.tsx, app/favicon.ico/route.ts,
 * app/icons/[file]/route.ts and lib/og.tsx.
 */
import { ImageResponse } from "next/og";
import { DEFAULT_LOGO, RING, ringDasharray, ringGeometry, type LogoStyle } from "@/lib/brand";

/** The two rings, still, in the logo's colours. `accent` replaces the inner ring's colour (a project's card). */
export function RingArt({ size, logo = DEFAULT_LOGO, variant = "mark", accent }: { size: number; logo?: LogoStyle; variant?: "mark" | "tile"; accent?: string }) {
  const { outer, inner } = ringGeometry(variant, logo.outer.thickness, logo.inner.thickness);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <g transform={`rotate(${RING.startDeg} 50 50)`}>
        {/* Inner band first: the outer one covers their overlap. */}
        <circle cx="50" cy="50" r={inner.r} stroke={accent ?? logo.inner.color} strokeWidth={inner.width} strokeDasharray={ringDasharray(inner.r)} />
        <circle cx="50" cy="50" r={outer.r} stroke={logo.outer.color} strokeWidth={outer.width} strokeDasharray={ringDasharray(outer.r)} />
      </g>
    </svg>
  );
}

const CORNER: Record<LogoStyle["iconShape"], string> = { rounded: "22%", square: "0", circle: "50%" };

/**
 * An icon: the ring (thick "tile" bands, readable at 16px) on the logo's
 * icon background, in the chosen shape. "square" fills the whole image, for
 * iOS (it rounds the corners itself) and Android's maskable icon (the ring
 * stays inside its 80% safe zone: the bands end 38/100 from the centre).
 */
export function iconImage(logo: LogoStyle, size: number, shape: LogoStyle["iconShape"] = logo.iconShape): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", backgroundColor: logo.iconBackground, borderRadius: CORNER[shape] }}>
        <RingArt size={size} logo={logo} variant="tile" />
      </div>
    ),
    { width: size, height: size }
  );
}

/** Wraps PNGs in an .ico container (every browser reads PNG entries). */
export function icoFile(images: Array<{ size: number; data: Uint8Array }>): Uint8Array {
  const headerSize = 6 + 16 * images.length;
  const total = headerSize + images.reduce((sum, image) => sum + image.data.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, images.length, true);
  let offset = headerSize;
  images.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    view.setUint8(entry, size >= 256 ? 0 : size); // width (0 means 256)
    view.setUint8(entry + 1, size >= 256 ? 0 : size); // height
    view.setUint16(entry + 4, 1, true); // colour planes
    view.setUint16(entry + 6, 32, true); // bits per pixel
    view.setUint32(entry + 8, data.length, true);
    view.setUint32(entry + 12, offset, true);
    out.set(data, offset);
    offset += data.length;
  });
  return out;
}
