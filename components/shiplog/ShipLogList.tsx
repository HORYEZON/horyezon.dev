/**
 * components/shiplog/ShipLogList.tsx — releases as a log: date · product · version · title.
 *
 * Used on the home page (latest few), on /log (everything) and on each case
 * study (that project's releases). `projects` turns a slug into a name and
 * colour; a release whose project is gone still shows, under its slug.
 */
import Link from "next/link";
import type { Project, ShipLogEntry } from "@/lib/content/types";
import { cn, formatDay } from "@/lib/utils";

type ShipLogListProps = {
  entries: ShipLogEntry[];
  projects: Project[];
  /** Hide the product column (a case study lists only its own releases). */
  hideProject?: boolean;
  className?: string;
};

export function ShipLogList({ entries, projects, hideProject = false, className }: ShipLogListProps) {
  const bySlug = new Map(projects.map((project) => [project.slug, project]));

  return (
    <ol className={cn("divide-y border-y", className)}>
      {entries.map((entry) => {
        const project = entry.projectSlug ? bySlug.get(entry.projectSlug) : undefined;
        return (
          <li
            key={entry.id}
            className={cn(
              "grid gap-x-6 gap-y-1 py-4 text-sm",
              hideProject ? "sm:grid-cols-[7rem_4.5rem_1fr]" : "sm:grid-cols-[7rem_12rem_4.5rem_1fr]"
            )}
          >
            <time dateTime={entry.shippedAt} className="font-mono text-xs leading-6 text-subtle">
              {formatDay(entry.shippedAt)}
            </time>
            {hideProject ? null : (
              <span className="flex items-center gap-2 truncate leading-6">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: project?.accentColor ?? "rgb(var(--subtle))" }}
                  aria-hidden="true"
                />
                {project ? (
                  <Link href={`/work/${project.slug}`} className="truncate text-muted hover:text-fg">
                    {project.slug}
                  </Link>
                ) : (
                  <span className="truncate text-muted">{entry.projectSlug ?? "horyezon"}</span>
                )}
              </span>
            )}
            <span className="font-mono text-xs leading-6 text-accent-text">{entry.version}</span>
            <span className="leading-6 text-fg/90">
              {entry.url ? (
                <a href={entry.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                  {entry.title}
                </a>
              ) : (
                entry.title
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
