/**
 * app/(site)/status/page.tsx — the status page.
 *
 * v0.3: each product's declared stage. Live checks (up/down, response time,
 * uptime history) arrive in v0.8 (Phase 7).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/ui/Badge";
import { PageHeader } from "@/components/ui/Section";
import { getProjects, getSiteSettings } from "@/lib/content";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Status",
  description: "Is everything up? The state of every Horyezon product.",
  alternates: { canonical: "/status" },
};

export default async function StatusPage() {
  const [settings, projects] = await Promise.all([getSiteSettings(), getProjects()]);
  if (!settings.features.status) notFound();

  return (
    <>
      <PageHeader kicker="Status" title="Is everything up?" lede="Every product and where it stands." />
      <div className="container-page py-12 sm:py-16">
        <p className="mb-8 font-mono text-xs text-subtle">Live checks and uptime history arrive in v0.8.</p>
        <ul className="divide-y rounded-2xl border">
          {projects.map((project) => (
            <li key={project.slug} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <span>
                <Link href={`/work/${project.slug}`} className="font-medium hover:underline">
                  {project.name}
                </Link>
                <span className="block font-mono text-xs text-subtle">
                  {project.liveUrl ? new URL(project.liveUrl).host : "not deployed"}
                </span>
              </span>
              <StatusBadge status={project.status} />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
