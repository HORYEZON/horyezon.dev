/**
 * app/apple-icon.tsx — the iPhone / iPad home-screen icon (/apple-icon),
 * drawn from Admin → Logo. Square: iOS rounds the corners itself.
 */
import { getSiteSettings } from "@/lib/content";
import { iconImage } from "@/lib/brand-image";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function AppleIcon() {
  const { logo } = await getSiteSettings();
  return iconImage(logo, size.width, "square");
}
