/**
 * lib/museum/doors.ts — which doors the Museum Room has, and where they go.
 *
 * One door per published project with its door switched on (Admin →
 * Projects → Museum door). The 3D room and its 2D fallback both read this,
 * so they always agree.
 *
 *   destination: the project's doorUrl, else its liveUrl
 *   no destination at all → a "Coming soon" door that opens the case study
 *
 * How each door looks (its colour, the words on it) and whether it's locked
 * are the Scene editor's (Admin → Museum Room, v1.5): styleDoors() in
 * lib/museum/scene.ts lays those over what this returns.
 */
import type { Project, ProjectStatus } from "@/lib/content/types";

export type Door = {
  slug: string;
  name: string;
  tagline: string;
  /** The words on the door: the Scene editor's, else the tagline. */
  description: string;
  status: ProjectStatus;
  /** The door's light: the Scene editor's colour, else the project's accent colour. */
  accentColor: string;
  version: string | null;
  /** Where entering takes you: the product itself, or its case study if it isn't live. */
  href: string;
  /** True when the door leads to another website (the product). */
  external: boolean;
  comingSoon: boolean;
  /** Locked in the Scene editor: shown, but it rattles and says `lockedMessage` instead of opening. */
  locked: boolean;
  lockedMessage: string;
  /** Locked because the product itself is under maintenance (v1.6, lib/status/maintenance.ts): its message is the product's. */
  maintenance: boolean;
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
        description: project.tagline,
        status: project.status,
        accentColor: project.accentColor,
        version: project.version,
        href: destination ?? `/work/${project.slug}`,
        external: Boolean(destination),
        comingSoon: !destination,
        locked: false,
        lockedMessage: "",
        maintenance: false,
      };
    });
}
