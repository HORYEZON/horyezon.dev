/**
 * components/projects/ProjectFilter.tsx — /work's status filter and grid.
 *
 * Filtering happens in the browser over the list the page already has, so
 * the page stays static (fast) and switching filters is instant.
 */
"use client";

import { useMemo, useState } from "react";
import { PROJECT_STATUS_META } from "@/lib/content/labels";
import { PROJECT_STATUSES, type Project, type ProjectStatus } from "@/lib/content/types";
import { cn } from "@/lib/utils";
import type { WorkCardStyle } from "@/lib/work";
import { ProjectCard } from "./ProjectCard";

export function ProjectFilter({ projects, cards = {} }: { projects: Project[]; cards?: Record<string, WorkCardStyle> }) {
  const [status, setStatus] = useState<ProjectStatus | "ALL">("ALL");

  // Only offer the statuses some project actually has.
  const available = useMemo(
    () => PROJECT_STATUSES.filter((value) => projects.some((project) => project.status === value)),
    [projects]
  );
  const shown = status === "ALL" ? projects : projects.filter((project) => project.status === status);

  const chip = (value: ProjectStatus | "ALL", label: string, count: number) => (
    <button
      key={value}
      type="button"
      onClick={() => setStatus(value)}
      aria-pressed={status === value}
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors",
        status === value ? "border-fg bg-fg text-bg" : "text-muted hover:border-line-strong hover:text-fg"
      )}
    >
      {label}
      <span className={cn("font-mono text-xs", status === value ? "text-bg/70" : "text-subtle")}>{count}</span>
    </button>
  );

  return (
    <div>
      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
        {chip("ALL", "All", projects.length)}
        {available.map((value) =>
          chip(value, PROJECT_STATUS_META[value].label, projects.filter((project) => project.status === value).length)
        )}
      </div>
      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((project) => (
          <ProjectCard key={project.slug} project={project} headingLevel={2} card={cards[project.slug]} />
        ))}
      </div>
    </div>
  );
}
