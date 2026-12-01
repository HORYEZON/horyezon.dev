/**
 * components/shiplog/ShipLogBrowser.tsx — /log's product filter and the log,
 * grouped by month. Filtering runs in the browser over the newest releases
 * /log was given; a product's whole history is on /work/<slug>/releases,
 * linked when its filter is on.
 */
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Project, ShipLogEntry } from "@/lib/content/types";
import { cn } from "@/lib/utils";
import { ShipLogList } from "./ShipLogList";

export function ShipLogBrowser({ entries, projects }: { entries: ShipLogEntry[]; projects: Project[] }) {
  const [slug, setSlug] = useState<string | null>(null);

  // Products that have at least one release, in the projects' own order.
  const products = useMemo(
    () => projects.filter((project) => entries.some((entry) => entry.projectSlug === project.slug)),
    [entries, projects]
  );
  const shown = slug ? entries.filter((entry) => entry.projectSlug === slug) : entries;

  const months = useMemo(() => {
    const groups = new Map<string, ShipLogEntry[]>();
    for (const entry of shown) {
      const month = new Date(entry.shippedAt).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
      groups.set(month, [...(groups.get(month) ?? []), entry]);
    }
    return Array.from(groups);
  }, [shown]);

  const chip = (value: string | null, label: string) => (
    <button
      key={value ?? "all"}
      type="button"
      onClick={() => setSlug(value)}
      aria-pressed={slug === value}
      className={cn(
        "inline-flex h-8 items-center rounded-full border px-3.5 font-mono text-xs transition-colors",
        slug === value ? "border-fg bg-fg text-bg" : "text-muted hover:border-line-strong hover:text-fg"
      )}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div role="group" aria-label="Filter by product" className="flex flex-wrap gap-2">
        {chip(null, "all")}
        {products.map((project) => chip(project.slug, project.slug))}
      </div>
      {slug ? (
        <p className="mt-4 text-sm text-muted">
          The latest {shown.length} here.{" "}
          <Link href={`/work/${slug}/releases`} className="text-accent-text hover:underline">
            Every {products.find((project) => project.slug === slug)?.name ?? slug} release, from the first →
          </Link>
        </p>
      ) : null}
      <div className="mt-10 space-y-12">
        {months.map(([month, list]) => (
          <section key={month} aria-label={month}>
            <h2 className="kicker">{month}</h2>
            <ShipLogList entries={list} projects={projects} hideProject={slug !== null} className="mt-4" />
          </section>
        ))}
      </div>
    </div>
  );
}
