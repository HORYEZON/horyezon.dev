/**
 * app/icon.tsx — the tab icon (/icon), drawn from Admin → Logo.
 * See lib/brand-image.tsx. Re-drawn at most every 5 minutes, and at once when
 * the logo is saved; browsers keep an old tab icon a while (a hard refresh shows the new one).
 */
import { getSiteSettings } from "@/lib/content";
import { iconImage } from "@/lib/brand-image";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function Icon() {
  const { logo } = await getSiteSettings();
  return iconImage(logo, size.width);
}
