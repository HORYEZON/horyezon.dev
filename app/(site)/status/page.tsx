/**
 * app/(site)/status/page.tsx — is everything up?
 *
 * Every product with a URL is checked from the server (lib/status): up or
 * down, how long it took to answer, and 30 days of uptime bars once the cron
 * has recorded some history. This site's own row reports its database.
 * Products that aren't deployed yet are listed with their stage.
 *
 * Re-rendered at most once a minute; the checks themselves are reused for
 * 5 minutes, so a busy page doesn't hammer the products.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OverallLine, UptimeBars, checkState, formatChecked } from "@/components/status/StatusParts";
import { StatusBadge, StatusDot } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/Section";
import { getProjects } from "@/lib/content";
import { TONE_TEXT } from "@/lib/content/labels";
import { env } from "@/lib/env";
import { SELF, getStatus, type CheckResult } from "@/lib/status";
import { CHECK_TIMEOUT_MS } from "@/lib/status/check";
import { getProductMaintenance } from "@/lib/status/maintenance";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Status",
  description: "Is everything up? Live checks and 30-day uptime for every Horyezon product.",
  alternates: { canonical: "/status" },
};

function Row({
  name,
  href,
  subtitle,
  result,
  days,
  maintenance,
}: {
  name: string;
  href?: string;
  subtitle: string;
  result: CheckResult;
  days: Parameters<typeof UptimeBars>[0]["days"];
  /** The product's own maintenance switch (v1.6): it answers, but visitors get its maintenance page. */
  maintenance?: { enabled: boolean; message: string };
}) {
  const state = maintenance?.enabled && result.ok ? { label: "Maintenance", tone: "warn" as const } : checkState(result);
  return (
    <li className="px-5 py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2.5 font-medium">
            <StatusDot tone={state.tone} />
            {href ? (
              <Link href={href} className="hover:underline">
                {name}
              </Link>
            ) : (
              name
            )}
          </p>
          <p className="ml-[18px] mt-0.5 break-all font-mono text-xs text-subtle">{subtitle}</p>
        </div>
        <div className="text-right font-mono text-xs">
          <p className={TONE_TEXT[state.tone]}>
            {state.label}
            {result.ok && result.latencyMs !== null ? <span className="text-muted"> · {result.latencyMs} ms</span> : null}
          </p>
          {result.error ? <p className="mt-0.5 text-subtle">{result.error}</p> : null}
          {maintenance?.enabled && maintenance.message ? <p className="mt-0.5 max-w-xs text-subtle">{maintenance.message}</p> : null}
        </div>
      </div>
      <UptimeBars days={days} className="mt-4" />
    </li>
  );
}

export default async function StatusPage() {
  const [status, projects, maintenance] = await Promise.all([getStatus({ live: true }), getProjects(), getProductMaintenance()]);
  if (!status) notFound();

  const bySlug = new Map(projects.map((p) => [p.slug, p]));
  const productResults = status.results.filter((r) => r.target !== SELF);
  const self = status.results.find((r) => r.target === SELF);
  const checkedAt = status.results.map((r) => r.checkedAt).sort().at(-1);
  const notDeployed = projects.filter((p) => !productResults.some((r) => r.target === p.slug));
  // Everything answers, but a product's own maintenance switch is on: say so rather than "all operational".
  const overall = status.overall === "up" && productResults.some((r) => r.ok && maintenance[r.target]?.enabled) ? "maintenance" : status.overall;
  const siteHost = new URL(env.siteUrl).host;

  return (
    <>
      <PageHeader kicker="Status" title="Is everything up?" lede="Every live product, checked from this site: whether it answers, and how fast.">
        <p className="mt-8 inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-panel/60 px-4 py-3 text-sm">
          <OverallLine state={overall} className="font-medium" />
          {checkedAt ? <span className="font-mono text-xs text-subtle">checked {formatChecked(checkedAt)} Manila</span> : null}
        </p>
      </PageHeader>

      <div className="container-page space-y-12 py-12 sm:py-16">
        {productResults.length || self ? (
          <section aria-labelledby="live-heading">
            <h2 id="live-heading" className="mb-4 text-lg font-semibold">
              Live
            </h2>
            <ul className="divide-y rounded-2xl border">
              {productResults.map((result) => {
                const project = bySlug.get(result.target);
                return (
                  <Row
                    key={result.target}
                    name={project?.name.split(" — ")[0] ?? result.target}
                    href={project ? `/work/${project.slug}` : undefined}
                    subtitle={result.url ? new URL(result.url).host : ""}
                    result={result}
                    days={status.uptime[result.target] ?? []}
                    maintenance={maintenance[result.target]}
                  />
                );
              })}
              {self ? <Row name={siteHost} subtitle={self.latencyMs !== null ? "this site · database round trip" : "this site"} result={self} days={status.uptime[SELF] ?? []} /> : null}
            </ul>
          </section>
        ) : (
          <p className="rounded-2xl border border-dashed px-5 py-8 text-center text-sm text-subtle">Nothing has been checked yet.</p>
        )}

        {notDeployed.length ? (
          <section aria-labelledby="later-heading">
            <h2 id="later-heading" className="mb-4 text-lg font-semibold">
              Not deployed yet
            </h2>
            <ul className="divide-y rounded-2xl border">
              {notDeployed.map((project) => (
                <li key={project.slug} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                  <Link href={`/work/${project.slug}`} className="font-medium hover:underline">
                    {project.name.split(" — ")[0]}
                  </Link>
                  <StatusBadge status={project.status} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="how-heading" className="max-w-2xl text-sm text-muted">
          <h2 id="how-heading" className="kicker mb-3">
            How it&apos;s checked
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              A check is a plain request to the product&apos;s address with a {CHECK_TIMEOUT_MS / 1000}-second limit. Up means it answered without an error;
              the time is how long the answer took to start.
            </li>
            <li>Checks run when this page is visited (at most every 5 minutes) and on a schedule that records them.</li>
            <li>The bars are the last 30 days of recorded checks, one per Manila day: green all up, amber a few misses, red an outage, grey no checks.</li>
            <li>Maintenance means the product answers but has its own maintenance switch on: visitors get its maintenance page, with the words shown here.</li>
          </ul>
        </section>
      </div>
    </>
  );
}
