/**
 * app/(site)/work/[slug]/page.tsx — a project's case study.
 *
 * Built at deploy time for every project (generateStaticParams). A project
 * added later in the admin is rendered on its first visit and cached.
 */
import { ArrowLeft, ArrowRight, DoorOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectCover } from "@/components/projects/ProjectCover";
import { JsonLd } from "@/components/seo/JsonLd";
import { ShipLogList } from "@/components/shiplog/ShipLogList";
import { Chip, StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Markdown } from "@/components/ui/Markdown";
import { getProject, getProjectReleases, getProjects, getSiteSettings } from "@/lib/content";
import { env } from "@/lib/env";
import { formatMonth } from "@/lib/utils";

export const revalidate = 300;

type Params = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) return { title: "Not found" };
  const description = project.summary.length > 160 ? `${project.summary.slice(0, 157)}…` : project.summary;
  return {
    title: project.name,
    description,
    alternates: { canonical: `/work/${project.slug}` },
    openGraph: { title: project.name, description, url: `/work/${project.slug}`, type: "article" },
  };
}

function timeline(startedAt: string | null, endedAt: string | null): string {
  if (!startedAt) return "—";
  return `${formatMonth(startedAt)} — ${endedAt ? formatMonth(endedAt) : "Present"}`;
}

export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  const [project, projects, allReleases, settings] = await Promise.all([
    getProject(slug),
    getProjects(),
    getProjectReleases(slug),
    getSiteSettings(),
  ]);
  if (!project) notFound();
  const releases = allReleases.slice(0, 8);

  const index = projects.findIndex((item) => item.slug === project.slug);
  const previous = index > 0 ? projects[index - 1] : null;
  const next = index < projects.length - 1 ? projects[index + 1] : null;
  const siteHost = new URL(env.siteUrl).host;
  const showDoor = settings.features.museum && project.doorEnabled;

  const facts = [
    { label: "Role", value: project.role || "—" },
    { label: "Timeline", value: timeline(project.startedAt, project.endedAt) },
    { label: "Version", value: project.version ?? "—" },
  ];

  const links = [
    project.liveUrl ? { label: "Live site", href: project.liveUrl } : null,
    project.repoUrl ? { label: "Source code", href: project.repoUrl } : null,
    project.docsUrl ? { label: "Docs", href: project.docsUrl } : null,
  ].filter((link): link is { label: string; href: string } => link !== null);

  return (
    <article>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: project.name,
          headline: project.tagline,
          description: project.summary,
          url: `${env.siteUrl}/work/${project.slug}`,
          ...(project.liveUrl ? { sameAs: project.liveUrl } : {}),
          ...(project.startedAt ? { dateCreated: project.startedAt } : {}),
          keywords: project.stack.join(", "),
          author: { "@type": "Person", name: settings.person.name },
          publisher: { "@type": "Organization", name: settings.brand.company },
        }}
      />

      <header className="border-b">
        <div className="container-page py-12 sm:py-16">
          <nav aria-label="Breadcrumb" className="font-mono text-xs text-subtle">
            <Link href="/work" className="hover:text-fg">
              Work
            </Link>{" "}
            / <span className="text-muted">{project.slug}</span>
          </nav>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <StatusBadge status={project.status} />
            {project.version ? <Chip>{project.version}</Chip> : null}
          </div>
          <h1 className="mt-4 text-4xl font-semibold tracking-display sm:text-5xl">{project.name}</h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">{project.tagline}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {project.liveUrl ? (
              <ButtonLink href={project.liveUrl} external>
                Visit {new URL(project.liveUrl).host}
              </ButtonLink>
            ) : null}
            {showDoor ? (
              <ButtonLink href={`/museum?door=${project.slug}`} variant="secondary">
                <DoorOpen size={15} aria-hidden="true" /> Enter its door
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </header>

      <div className="container-page py-12 sm:py-16">
        {/* Still here (no clip): the drawing takes the card's own colours, letters and version (Admin → Work cards). */}
        <ProjectCover project={project} priority className="rounded-2xl" card={settings.work.cards[project.slug]} />

        <dl className="mt-10 grid gap-px overflow-hidden rounded-2xl border bg-line sm:grid-cols-3">
          {facts.map((fact) => (
            <div key={fact.label} className="bg-bg p-5">
              <dt className="kicker">{fact.label}</dt>
              <dd className="mt-2 text-sm text-fg">{fact.value}</dd>
            </div>
          ))}
        </dl>

        {project.metrics.length > 0 ? (
          <dl className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
            {project.metrics.map((metric) => (
              // <dt> must come first in the markup; flex-col-reverse puts the number on top.
              <div key={metric.label} className="flex flex-col-reverse">
                <dt className="mt-1 font-mono text-xs uppercase tracking-wider text-subtle">{metric.label}</dt>
                <dd className="text-3xl font-semibold tracking-tight">{metric.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-14 grid gap-14 lg:grid-cols-[1fr_18rem]">
          <div className="min-w-0 space-y-14">
            <section aria-labelledby="overview">
              <h2 id="overview" className="text-2xl font-semibold tracking-tight">
                Overview
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-fg/90">{project.summary}</p>
              {project.body ? <Markdown source={project.body} siteHost={siteHost} className="mt-5" /> : null}
            </section>

            {project.highlights.length > 0 ? (
              <section aria-labelledby="highlights">
                <h2 id="highlights" className="text-2xl font-semibold tracking-tight">
                  Highlights
                </h2>
                <ul className="mt-5 space-y-3">
                  {project.highlights.map((highlight) => (
                    <li key={highlight} className="flex gap-3 leading-relaxed text-muted">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full" style={{ backgroundColor: project.accentColor }} aria-hidden="true" />
                      {highlight}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {project.architecture ? (
              <section aria-labelledby="architecture">
                <h2 id="architecture" className="text-2xl font-semibold tracking-tight">
                  How it&apos;s built
                </h2>
                <Markdown source={project.architecture} siteHost={siteHost} className="mt-5" />
              </section>
            ) : null}

            {project.images.length > 0 ? (
              <section aria-labelledby="gallery">
                <h2 id="gallery" className="text-2xl font-semibold tracking-tight">
                  Gallery
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {project.images.map((image, i) => (
                    // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP from R2
                    <img
                      key={image}
                      src={image}
                      alt={`${project.name}, screenshot ${i + 1}`}
                      width={1600}
                      height={1000}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[16/10] w-full rounded-xl border object-cover"
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <aside className="space-y-10 lg:sticky lg:top-24 lg:self-start">
            <div>
              <h2 className="kicker">Stack</h2>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {project.stack.map((tech) => (
                  <Chip key={tech}>{tech}</Chip>
                ))}
              </div>
            </div>
            {links.length > 0 ? (
              <div>
                <h2 className="kicker">Links</h2>
                <ul className="mt-4 space-y-2 text-sm">
                  {links.map((link) => (
                    <li key={link.href}>
                      <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-fg">
                        {link.label} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>

        {releases.length > 0 ? (
          <section aria-labelledby="releases" className="mt-16">
            <div className="flex items-end justify-between gap-4">
              <h2 id="releases" className="text-2xl font-semibold tracking-tight">
                Recent releases
              </h2>
              <Link href={`/work/${project.slug}/releases`} className="text-sm text-muted hover:text-fg">
                {allReleases.length > releases.length ? `All ${allReleases.length} releases →` : "Release notes →"}
              </Link>
            </div>
            <ShipLogList entries={releases} projects={projects} hideProject className="mt-6" />
          </section>
        ) : null}

        <nav aria-label="More projects" className="mt-16 grid gap-4 border-t pt-8 sm:grid-cols-2">
          {previous ? (
            <Link href={`/work/${previous.slug}`} className="group rounded-xl border p-5 transition-colors hover:border-line-strong">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-subtle">
                <ArrowLeft size={13} aria-hidden="true" /> Previous
              </span>
              <span className="mt-2 block font-medium">{previous.name}</span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/work/${next.slug}`} className="group rounded-xl border p-5 text-right transition-colors hover:border-line-strong">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-subtle">
                Next <ArrowRight size={13} aria-hidden="true" />
              </span>
              <span className="mt-2 block font-medium">{next.name}</span>
            </Link>
          ) : null}
        </nav>
      </div>
    </article>
  );
}
