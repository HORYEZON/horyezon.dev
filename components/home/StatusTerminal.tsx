/**
 * components/home/StatusTerminal.tsx — the hero's `$ horyezon ps` card.
 *
 * Every product as a line in a terminal: name, version and status, each
 * linking to its case study. It's the DevOps-flavoured index of the whole
 * site, and it stays honest: what it shows is the projects' own data.
 * (Phase 7 adds live response times from the status checks.)
 */
import Link from "next/link";
import { StatusDot } from "@/components/ui/Badge";
import { PROJECT_STATUS_META } from "@/lib/content/labels";
import type { Project } from "@/lib/content/types";

export function StatusTerminal({ projects }: { projects: Project[] }) {
  const live = projects.filter((project) => PROJECT_STATUS_META[project.status].tone === "ok").length;

  return (
    <div className="overflow-hidden rounded-xl border border-line-strong bg-panel/80 shadow-2xl shadow-black/20 backdrop-blur">
      <div className="flex items-center justify-between border-b px-4 py-2.5">
        <span className="font-mono text-xs text-subtle">horyezon — ps</span>
        <span className="inline-flex items-center gap-2 font-mono text-xs text-muted">
          <StatusDot tone="ok" pulse />
          {live} live
        </span>
      </div>
      <div className="px-4 py-4 font-mono text-[13px] leading-7">
        <p className="text-subtle">
          <span className="text-accent-text">$</span> horyezon ps --all
        </p>
        <div className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 text-[11px] uppercase tracking-wider text-subtle sm:grid-cols-[1fr_4.5rem_6.5rem]">
          <span>name</span>
          <span className="hidden sm:block">version</span>
          <span>status</span>
        </div>
        <ul>
          {projects.map((project) => {
            const meta = PROJECT_STATUS_META[project.status];
            return (
              <li key={project.slug}>
                <Link
                  href={`/work/${project.slug}`}
                  className="-mx-2 grid grid-cols-[1fr_auto] gap-x-4 rounded px-2 text-muted transition-colors hover:bg-raised hover:text-fg sm:grid-cols-[1fr_4.5rem_6.5rem]"
                >
                  <span className="truncate">{project.slug}</span>
                  <span className="hidden text-subtle sm:block">{project.version ?? "—"}</span>
                  <span className="inline-flex items-center gap-2 lowercase">
                    <StatusDot tone={meta.tone} />
                    {meta.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-subtle">
          <span className="text-accent-text">$</span> <span className="animate-caret">▍</span>
        </p>
      </div>
    </div>
  );
}
