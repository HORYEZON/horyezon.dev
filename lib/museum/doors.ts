/**
 * lib/museum/doors.ts — which doors the Museum Room has, and where they go.
 *
 * One door per published project with its door switched on (Admin →
 * Projects → Museum door). The 3D room and its 2D fallback both read this,
 * so they always agree.
 *
 *   destination: the project's doorUrl, else its liveUrl
 *   no destination at all → a "Coming soon" door that opens the case study
 */
import type { Project, ProjectStatus } from "@/lib/content/types";

export type Door = {
  slug: string;
  name: string;
  tagline: string;
  status: ProjectStatus;
  accentColor: string;
  version: string | null;
  /** Where entering takes you: the product itself, or its case study if it isn't live. */
  href: string;
  /** True when the door leads to another website (the product). */
  external: boolean;
  comingSoon: boolean;
};

export function doorsFromProjects(projects: Project[]): Door[] {
  return projects
    .filter((project) => project.doorEnabled)
    .map((project) => {
      const destination = project.doorUrl ?? project.liveUrl;
      return {
        slug: project.slug,
        name: project.name.split(" — ")[0],
        tagline: project.tagline,
        status: project.status,
        accentColor: project.accentColor,
        version: project.version,
        href: destination ?? `/work/${project.slug}`,
        external: Boolean(destination),
        comingSoon: !destination,
      };
    });
}
