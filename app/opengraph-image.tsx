/**
 * app/opengraph-image.tsx — the site's share card (1200×630), for every page
 * that doesn't have its own. Drawn at build time; see lib/og.tsx.
 */
import { ImageResponse } from "next/og";
import { getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";
import { OG_SIZE, OgCard, ogFonts } from "@/lib/og";

export const alt = "Horyezon Indie Solutions Inc. — John Ryan Briz";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function OpengraphImage() {
  const { person, brand, logo } = await getSiteSettings();
  return new ImageResponse(
    (
      <OgCard
        kicker={brand.company}
        title={person.name}
        subtitle={person.title}
        footer={`${new URL(env.siteUrl).host} · Work · Museum Room · Arcade · Ship log`}
        logo={logo}
      />
    ),
    { ...OG_SIZE, fonts: await ogFonts() }
  );
}
