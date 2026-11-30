/**
 * app/(site)/work/[slug]/opengraph-image.tsx — a project's share card, in its
 * own accent colour. One per project, drawn at build time (lib/og.tsx).
 */
import { ImageResponse } from "next/og";
import { getProject, getProjects, getSiteSettings } from "@/lib/content";
import { PROJECT_STATUS_META } from "@/lib/content/labels";
import { env } from "@/lib/env";
import { OG_SIZE, OgCard, ogFonts } from "@/lib/og";

export const alt = "Project case study";
export const size = OG_SIZE;
export const contentType = "image/png";

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((project) => ({ slug: project.slug }));
}

export default async function ProjectOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [project, { logo }] = await Promise.all([getProject(slug), getSiteSettings()]);
  const host = new URL(env.siteUrl).host;

  if (!project) {
    return new ImageResponse(<OgCard kicker="Horyezon" title="Work" subtitle="Case studies" footer={host} logo={logo} />, {
      ...OG_SIZE,
      fonts: await ogFonts(),
    });
  }

  const status = PROJECT_STATUS_META[project.status].label;
  return new ImageResponse(
    (
      <OgCard
        kicker={`Case study · ${status}${project.version ? ` · ${project.version}` : ""}`}
        title={project.name.split(" — ")[0]}
        subtitle={project.tagline}
        footer={`${host}/work/${project.slug}`}
        accent={project.accentColor}
        logo={logo}
      />
    ),
    { ...OG_SIZE, fonts: await ogFonts() }
  );
}
