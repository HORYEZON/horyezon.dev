/**
 * app/(site)/work/[slug]/releases/opengraph-image.tsx — the share card for a
 * product's release notes: how many releases, first to latest, in the
 * product's accent colour (lib/og.tsx, like the case study's card).
 */
import { ImageResponse } from "next/og";
import { getProject, getProjectReleases, getProjects, getSiteSettings } from "@/lib/content";
import { releaseSpan } from "@/lib/content/release-notes";
import { env } from "@/lib/env";
import { OG_SIZE, OgCard, ogFonts } from "@/lib/og";

export const alt = "Release notes";
export const size = OG_SIZE;
export const contentType = "image/png";

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((project) => ({ slug: project.slug }));
}

export default async function ReleaseNotesOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [project, releases, { logo }] = await Promise.all([getProject(slug), getProjectReleases(slug), getSiteSettings()]);
  const host = new URL(env.siteUrl).host;
  const span = releaseSpan(releases);
  const name = project?.name.split(" — ")[0] ?? "Release notes";

  return new ImageResponse(
    (
      <OgCard
        kicker={`Release notes · ${releases.length} ${releases.length === 1 ? "release" : "releases"}`}
        title={name}
        subtitle={span ? `Every release, ${span.first.version || "the first"} to ${span.latest.version || "now"}.` : "Releases, as they ship."}
        footer={`${host}/work/${slug}/releases`}
        accent={project?.accentColor}
        logo={logo}
      />
    ),
    { ...OG_SIZE, fonts: await ogFonts() }
  );
}
