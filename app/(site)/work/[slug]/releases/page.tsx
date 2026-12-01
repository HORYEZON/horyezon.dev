/**
 * app/(site)/work/[slug]/releases/page.tsx — one product's release notes,
 * every release from its first version to now, grouped by year.
 *
 * Where the Horyezon logo in each product's "What's New" panel leads. The
 * list is the ship log for this product: the releases imported from its
 * Progress Timeline, the notes copied from its What's New panel every day
 * (lib/releases/sync.ts), and anything written in Admin → Ship log.
 *
 * Each version has an anchor, so /work/kalamari-arts/releases#v7.9 opens at
 * that release.
 */
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chip } from "@/components/ui/Badge";
import { Markdown } from "@/components/ui/Markdown";
import { PageHeader } from "@/components/ui/Section";
import { getProject, getProjectReleases, getProjects } from "@/lib/content";
import { groupReleasesByYear, releaseSpan } from "@/lib/content/release-notes";
import { env } from "@/lib/env";
import { formatDay, formatMonth } from "@/lib/utils";

export const revalidate = 300;

type Params = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const [project, releases] = await Promise.all([getProject(slug), getProjectReleases(slug)]);
  if (!project) return { title: "Not found" };
  const span = releaseSpan(releases);
  const title = `${project.name} release notes`;
  const description = span
    ? `Every ${project.name} release, ${span.first.version || "the first"} to ${span.latest.version || "now"}: what changed, and when.`
    : `${project.name}'s releases, as they ship.`;
  const url = `/work/${project.slug}/releases`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, type: "article" } };
}

export default async function ReleaseNotesPage({ params }: Params) {
  const { slug } = await params;
  const [project, releases] = await Promise.all([getProject(slug), getProjectReleases(slug)]);
  if (!project) notFound();

  const years = groupReleasesByYear(releases);
  const span = releaseSpan(releases);
  const siteHost = new URL(env.siteUrl).host;
  const lede = span
    ? `${releases.length} ${releases.length === 1 ? "release" : "releases"}, from ${span.first.version || "the first"} (${formatMonth(span.first.shippedAt)}) to ${span.latest.version || "the latest"} (${formatMonth(span.latest.shippedAt)}). Newest first.`
    : "Nothing has shipped yet. Releases show here as they do.";

  return (
    <>
      <PageHeader kicker={`${project.name} · Release notes`} title={`Every ${project.name} release`} lede={lede}>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <Link href={`/work/${project.slug}`} className="inline-flex items-center gap-1.5 text-muted hover:text-fg">
            <ArrowLeft size={14} aria-hidden="true" /> The {project.name} case study
          </Link>
          {project.liveUrl ? (
            <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-muted hover:text-fg">
              Visit {new URL(project.liveUrl).host} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ) : null}
          <Link href="/log" className="text-muted hover:text-fg">
            All products&rsquo; ship log
          </Link>
        </div>
      </PageHeader>

      <div className="container-page py-12 sm:py-16">
        {years.length > 1 ? (
          <nav aria-label="Years" className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="text-subtle">Jump to</span>
            {years.map(({ year, entries }) => (
              <a key={year} href={`#year-${year}`} className="inline-flex h-8 items-center rounded-full border px-3.5 text-muted hover:border-line-strong hover:text-fg">
                {year} <span className="ml-1.5 text-subtle">{entries.length}</span>
              </a>
            ))}
          </nav>
        ) : null}

        <div className={years.length > 1 ? "mt-10 space-y-14" : "space-y-14"}>
          {years.map(({ year, entries }) => (
            // Long histories: the browser lays out only the years on screen.
            <section key={year} id={`year-${year}`} aria-labelledby={`year-${year}-heading`} className="scroll-mt-24 [contain-intrinsic-size:auto_2000px] [content-visibility:auto]">
              <h2 id={`year-${year}-heading`} className="kicker">
                {year}
              </h2>
              <ol className="mt-4 divide-y border-y">
                {entries.map((entry) => (
                  <li key={entry.id} id={entry.anchor ?? undefined} className="grid scroll-mt-24 gap-x-6 gap-y-1 py-5 sm:grid-cols-[7rem_1fr]">
                    <div className="flex items-baseline gap-3 sm:flex-col sm:gap-1">
                      <span className="font-mono text-sm text-accent-text">{entry.version || "—"}</span>
                      <time dateTime={entry.shippedAt} className="font-mono text-xs text-subtle">
                        {formatDay(entry.shippedAt)}
                      </time>
                    </div>
                    <div className="min-w-0">
                      {entry.category ? <Chip className="mb-2">{entry.category}</Chip> : null}
                      <h3 className="font-medium leading-snug text-fg">{entry.title}</h3>
                      {entry.body ? <Markdown source={entry.body} siteHost={siteHost} headingBase={3} className="mt-2 text-sm text-muted" /> : null}
                      {entry.url ? (
                        <a href={entry.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-accent-text hover:underline">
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
      </div>
    </>
  );
}
