/**
 * app/(site)/work/[slug]/releases/page.tsx — one product's release notes,
 * every release from its first version to now, a page at a time.
 *
 * Where the Horyezon logo in each product's "What's New" panel leads. The
 * list is the ship log for this product: the releases imported from its
 * Progress Timeline, the notes copied from its What's New panel every day
 * (lib/releases/sync.ts), and anything written in Admin → Ship log.
 *
 * The state is in the address, as on /log: ?page=2&per=20 (5, 10 or 20 to a
 * page) and ?from=…&to=… (a date range; the year chips are shortcuts for
 * one year). Each version on the page has an anchor, so
 * /work/kalamari-arts/releases#v7.9 opens at that release.
 */
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListDateFilter } from "@/components/lists/ListDateFilter";
import { Chip } from "@/components/ui/Badge";
import { Markdown } from "@/components/ui/Markdown";
import { Pagination } from "@/components/ui/Pagination";
import { PageHeader } from "@/components/ui/Section";
import { getProject, getProjectReleases } from "@/lib/content";
import {
  formatDayParam,
  inDateRange,
  listHref,
  paginate,
  readListQuery,
} from "@/lib/content/paging";
import { groupReleasesByYear, releaseSpan } from "@/lib/content/release-notes";
import { env } from "@/lib/env";
import { cn, formatDay, formatMonth } from "@/lib/utils";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [project, releases, query] = await Promise.all([
    getProject(slug),
    getProjectReleases(slug),
    searchParams.then(readListQuery),
  ]);
  if (!project) return { title: "Not found" };
  const span = releaseSpan(releases);
  const title =
    query.page > 1
      ? `${project.name} release notes, page ${query.page}`
      : `${project.name} release notes`;
  const description = span
    ? `Every ${project.name} release, ${span.first.version || "the first"} to ${span.latest.version || "now"}: what changed, and when.`
    : `${project.name}'s releases, as they ship.`;
  const url = `/work/${project.slug}/releases`;
  return {
    title,
    description,
    alternates: { canonical: query.page > 1 ? `${url}?page=${query.page}` : url },
    openGraph: { title, description, url, type: "article" },
  };
}

export default async function ReleaseNotesPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const [project, releases, query] = await Promise.all([
    getProject(slug),
    getProjectReleases(slug),
    searchParams.then(readListQuery),
  ]);
  if (!project) notFound();

  const path = `/work/${project.slug}/releases`;
  const span = releaseSpan(releases);
  const siteHost = new URL(env.siteUrl).host;
  const matching = releases.filter((entry) => inDateRange(entry.shippedAt, query.from, query.to));
  const view = paginate(matching, query.page, query.per);
  const years = groupReleasesByYear(view.items);
  const current = { from: query.from, to: query.to, per: query.per, page: view.page };
  const href = (changes: Record<string, string | number | null>) =>
    listHref(path, current, changes);

  // Every year with a release, newest first, with its count: one-tap date ranges.
  const yearCounts = Array.from(
    releases.reduce(
      (counts, entry) =>
        counts.set(entry.shippedAt.slice(0, 4), (counts.get(entry.shippedAt.slice(0, 4)) ?? 0) + 1),
      new Map<string, number>()
    )
  );
  const isYear = (year: string) => query.from === `${year}-01-01` && query.to === `${year}-12-31`;

  const lede = span
    ? `${releases.length} ${releases.length === 1 ? "release" : "releases"}, from ${span.first.version || "the first"} (${formatMonth(span.first.shippedAt)}) to ${span.latest.version || "the latest"} (${formatMonth(span.latest.shippedAt)}). Newest first.`
    : "Nothing has shipped yet. Releases show here as they do.";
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
        kicker={`${project.name} · Release notes`}
        title={`Every ${project.name} release`}
        lede={lede}
      >
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <Link
            href={`/work/${project.slug}`}
            className="inline-flex items-center gap-1.5 text-muted hover:text-fg"
          >
            <ArrowLeft size={14} aria-hidden="true" /> The {project.name} case study
          </Link>
          {project.liveUrl ? (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-muted hover:text-fg"
            >
              Visit {new URL(project.liveUrl).host} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : null}
          <Link href="/log" className="text-muted hover:text-fg">
            All products&rsquo; ship log
          </Link>
        </div>
      </PageHeader>

      <div className="container-page py-12 sm:py-16">
        {releases.length > 0 ? (
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
            <nav aria-label="Years" className="flex flex-wrap items-center gap-2 font-mono text-xs">
              {yearCounts.map(([year, count]) => (
                <Link
                  key={year}
                  href={
                    isYear(year)
                      ? href({ from: null, to: null, page: null })
                      : href({ from: `${year}-01-01`, to: `${year}-12-31`, page: null })
                  }
                  scroll={false}
                  aria-current={isYear(year) ? "true" : undefined}
                  className={cn(
                    "inline-flex h-8 items-center rounded-full border px-3.5 transition-colors",
                    isYear(year)
                      ? "border-fg bg-fg text-bg"
                      : "text-muted hover:border-line-strong hover:text-fg"
                  )}
                >
                  {year}{" "}
                  <span className={cn("ml-1.5", isYear(year) ? "text-bg/70" : "text-subtle")}>
                    {count}
                  </span>
                </Link>
              ))}
            </nav>
            <ListDateFilter path={path} current={current} />
          </div>
        ) : null}

        {range ? (
          <p className="mt-5 text-sm text-muted">
            {matching.length} {matching.length === 1 ? "release" : "releases"} {range}.
          </p>
        ) : null}

        {view.items.length > 0 ? (
          <div className="mt-10 space-y-14">
            {years.map(({ year, entries }) => (
              <section key={year} aria-labelledby={`year-${year}-heading`}>
                <h2 id={`year-${year}-heading`} className="kicker">
                  {year}
                </h2>
                <ol className="mt-4 divide-y border-y">
                  {entries.map((entry) => (
                    <li
                      key={entry.id}
                      id={entry.anchor ?? undefined}
                      className="grid scroll-mt-24 gap-x-6 gap-y-1 py-5 sm:grid-cols-[7rem_1fr]"
                    >
                      <div className="flex items-baseline gap-3 sm:flex-col sm:gap-1">
                        <span className="font-mono text-sm text-accent-text">
                          {entry.version || "—"}
                        </span>
                        <time dateTime={entry.shippedAt} className="font-mono text-xs text-subtle">
                          {formatDay(entry.shippedAt)}
                        </time>
                      </div>
                      <div className="min-w-0">
                        {entry.category ? <Chip className="mb-2">{entry.category}</Chip> : null}
                        <h3 className="font-medium leading-snug text-fg">{entry.title}</h3>
                        {entry.body ? (
                          <Markdown
                            source={entry.body}
                            siteHost={siteHost}
                            headingBase={3}
                            className="mt-2 text-sm text-muted"
                          />
                        ) : null}
                        {entry.url ? (
                          <a
                            href={entry.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-sm text-accent-text hover:underline"
                          >
                            More about it <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        ) : releases.length > 0 ? (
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
        ) : null}

        {releases.length > 0 ? (
          <Pagination
            {...view}
            per={query.per}
            noun={["release", "releases"]}
            href={(change) => href(change)}
            className="mt-12 border-t pt-6"
          />
        ) : null}
      </div>
    </>
  );
}
