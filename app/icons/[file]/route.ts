/**
 * GET /icons/<file> — the web app manifest's icons (app/manifest.ts), drawn
 * from Admin → Logo (lib/brand-image.tsx). The maskable one fills the square:
 * Android cuts it into its own shape, and the ring stays inside the safe zone.
 */
import { notFound } from "next/navigation";
import { getSiteSettings } from "@/lib/content";
import { iconImage } from "@/lib/brand-image";

export const revalidate = 300;
export const dynamicParams = false;

const FILES = {
  "icon-192.png": { size: 192, maskable: false },
  "icon-512.png": { size: 512, maskable: false },
  "maskable-512.png": { size: 512, maskable: true },
} as const;

export function generateStaticParams() {
  return Object.keys(FILES).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const icon = FILES[file as keyof typeof FILES];
  if (!icon) notFound();
  const { logo } = await getSiteSettings();
  return iconImage(logo, icon.size, icon.maskable ? "square" : logo.iconShape);
}
