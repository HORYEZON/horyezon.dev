/**
 * GET /favicon.ico — for browsers and tools that ask for it by name.
 * 16, 32 and 48 px PNGs in one .ico, drawn from Admin → Logo
 * (lib/brand-image.tsx). Pages link the PNG at /icon instead.
 */
import { getSiteSettings } from "@/lib/content";
import { icoFile, iconImage } from "@/lib/brand-image";

export const revalidate = 300;

export async function GET() {
  const { logo } = await getSiteSettings();
  const images = await Promise.all(
    [16, 32, 48].map(async (size) => ({ size, data: new Uint8Array(await iconImage(logo, size).arrayBuffer()) }))
  );
  return new Response(icoFile(images) as BodyInit, { headers: { "content-type": "image/x-icon" } });
}
