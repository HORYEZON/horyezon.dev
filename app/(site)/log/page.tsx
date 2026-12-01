/**
 * app/(site)/log/page.tsx — the ship log: every release across the products,
 * newest first, grouped by month, a page at a time.
 *
 * The state is in the address, so every view is a link:
 *   ?product=kalamari-arts   one product's releases
 *   ?from=2026-11-01&to=…    a date range (either end may be left open)
 *   ?page=2&per=20           the page, and 5, 10 or 20 to a page (10 by default)
 * Each product's own page (/work/<slug>/releases) shows the notes in full.
 */
import { Rss } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ListDateFilter } from "@/components/lists/ListDateFilter";
import { ShipLogList } from "@/components/shiplog/ShipLogList";
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader } from "@/components/ui/Section";
import { getProjects, getShipLog } from "@/lib/content";
import {
  formatDayParam,
  inDateRange,
  listHref,
  paginate,
  readListQuery,
} from "@/lib/content/paging";
import type { ShipLogEntry } from "@/lib/content/types";
import { cn } from "@/lib/utils";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page } = readListQuery(await searchParams);
  return {
    title: page > 1 ? `Ship log, page ${page}` : "Ship log",
    description: "Every release across Horyezon's products: small, numbered and dated.",
    alternates: {
      canonical: page > 1 ? `/log?page=${page}` : "/log",
      types: { "application/rss+xml": "/log/rss.xml" },
    },
  };
}

function byMonth(entries: ShipLogEntry[]): Array<[string, ShipLogEntry[]]> {
  const groups = new Map<string, ShipLogEntry[]>();
  for (const entry of entries) {
    const month = new Date(entry.shippedAt).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    groups.set(month, [...(groups.get(month) ?? []), entry]);
  }
  return Array.from(groups);
}

export default async function ShipLogPage({ searchParams }: Props) {
  const params = await searchParams;
  const [entries, projects] = await Promise.all([getShipLog(), getProjects()]);
  const query = readListQuery(params);

  // Products that have at least one release, in the projects' own order.
  const products = projects.filter((project) =>
    entries.some((entry) => entry.projectSlug === project.slug)
  );
  const wanted = typeof params.product === "string" ? params.product : null;
  const product = products.find((project) => project.slug === wanted) ?? null;

  const matching = entries.filter(
    (entry) =>
      (!product || entry.projectSlug === product.slug) &&
      inDateRange(entry.shippedAt, query.from, query.to)
  );
  const view = paginate(matching, query.page, query.per);
  const current = {
    product: product?.slug ?? null,
    from: query.from,
    to: query.to,
    per: query.per,
    page: view.page,
  };
  const href = (changes: Record<string, string | number | null>) =>
    listHref("/log", current, changes);

  const chip = (slug: string | null, label: string) => (
    <Link
      key={slug ?? "all"}
      href={href({ product: slug, page: null })}
      scroll={false}
      aria-current={(product?.slug ?? null) === slug ? "true" : undefined}
      className={cn(
        "inline-flex h-8 items-center rounded-full border px-3.5 font-mono text-xs transition-colors",
        (product?.slug ?? null) === slug
          ? "border-fg bg-fg text-bg"
          : "text-muted hover:border-line-strong hover:text-fg"
      )}
    >
      {label}
    </Link>
  );

  const range =
    query.from && query.to
      ? `between ${formatDayParam(query.from)} and ${formatDayParam(query.to)}`
      : query.from
        ? `since ${formatDayParam(query.from)}`
        : query.to
          ? `up to ${formatDayParam(query.to)}`
          : null;

  return (
    <>
      <PageHeader
        kicker="Ship log"
        title="Every release, in order"
        lede="Products get better in small steps. This is each step, newest first."
      >
        <a
          href="/log/rss.xml"
          className="mt-6 inline-flex items-center gap-2 font-mono text-xs text-muted hover:text-fg"
        >
          <Rss size={14} aria-hidden="true" /> RSS feed
        </a>
      </PageHeader>
      <div className="container-page py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <nav aria-label="Filter by product" className="flex flex-wrap gap-2">
            {chip(null, "all")}
            {products.map((project) => chip(project.slug, project.slug))}
          </nav>
          <ListDateFilter path="/log" current={current} />
        </div>

        {product || range ? (
          <p className="mt-5 text-sm text-muted">
            {matching.length} {matching.length === 1 ? "release" : "releases"}
            {product ? ` of ${product.name}` : ""}
            {range ? ` ${range}` : ""}.{" "}
            {product ? (
              <Link
                href={`/work/${product.slug}/releases`}
                className="text-accent-text hover:underline"
              >
                Its release notes, in full →
              </Link>
            ) : null}
          </p>
        ) : null}

        {view.items.length > 0 ? (
          <div className="mt-10 space-y-12">
            {byMonth(view.items).map(([month, list]) => (
              <section key={month} aria-label={month}>
                <h2 className="kicker">{month}</h2>
                <ShipLogList
                  entries={list}
                  projects={projects}
                  hideProject={product !== null}
                  className="mt-4"
                />
              </section>
            ))}
          </div>
        ) : (
          <p className="mt-12 rounded-xl border border-dashed px-6 py-12 text-center text-muted">
            Nothing shipped {range ?? "here"}.{" "}
            <Link
              href={href({ from: null, to: null, page: null })}
              scroll={false}
              className="text-accent-text hover:underline"
            >
              Clear the dates
            </Link>
          </p>
        )}

        <Pagination
          {...view}
          per={query.per}
          noun={["release", "releases"]}
          href={(change) => href(change)}
          className="mt-12 border-t pt-6"
        />
      </div>
    </>
  );
}
