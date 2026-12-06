/**
 * components/projects/ProjectCard.tsx — one project in a grid.
 *
 * The whole card opens the case study (the title's link is stretched over
 * the card with `after:absolute after:inset-0`), while "Live ↗" stays its own
 * link above that layer, so there are no nested links. So does the clip's
 * pause button (v1.7, Admin → Work cards: `card`).
 */
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Chip, StatusBadge } from "@/components/ui/Badge";
import type { CardProject, WorkCardStyle } from "@/lib/work";
import { ProjectCover } from "./ProjectCover";

export function ProjectCard({ project, headingLevel = 3, card }: { project: Omit<CardProject, "id" | "featured" | "published">; headingLevel?: 2 | 3; card?: WorkCardStyle }) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className="group relative flex flex-col rounded-2xl border bg-panel/40 p-3 transition-colors hover:border-line-strong hover:bg-panel">
      <ProjectCover project={project} card={card} motion />
      <div className="flex flex-1 flex-col px-2 pb-2 pt-5">
        <div className="flex items-start justify-between gap-3">
          <Heading className="text-lg font-semibold tracking-tight">
            <Link
              href={`/work/${project.slug}`}
              className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none"
            >
              {project.name}
            </Link>
          </Heading>
          <StatusBadge status={project.status} className="mt-0.5 shrink-0" />
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted">{project.tagline}</p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {project.stack.slice(0, 4).map((tech) => (
            <Chip key={tech}>{tech}</Chip>
          ))}
          {project.stack.length > 4 ? <Chip>+{project.stack.length - 4}</Chip> : null}
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-sm">
          <span className="font-mono text-xs text-subtle">
            {project.version ? `${project.version} · ` : ""}case study →
          </span>
          {project.liveUrl ? (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-10 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-muted transition-colors hover:text-fg"
              // The name starts with the visible word ("Live"), as WCAG 2.5.3 asks.
              aria-label={`Live: ${project.name}, opens in a new tab`}
            >
              Live <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
