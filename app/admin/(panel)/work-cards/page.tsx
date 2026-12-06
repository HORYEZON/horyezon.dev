/**
 * /admin/work-cards — how each product's card looks in "Products I've
 * designed, built and run" (v1.7): its video (a minute at most) or the drawn
 * ring art with its own colours, letters and version, with the card as
 * visitors see it. Since v1.8 also "+ Add project", and each card's own facts
 * (featured, shown, name, description, website, status), saved on the
 * project. See components/admin/WorkCardsForm.tsx and lib/work.ts.
 *
 * Every project is listed, drafts too (the admin's own read, fresh), with the
 * version the site shows (its newest release, from the cached public list).
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { WorkCardsForm } from "@/components/admin/WorkCardsForm";
import { listRows } from "@/lib/admin/data";
import { resourceFrom } from "@/lib/admin/routes";
import { readSettings } from "@/lib/admin/settings";
import { getProjects } from "@/lib/content";
import { features } from "@/lib/env";
import { cardProjectFrom } from "@/lib/work";

export const metadata: Metadata = { title: "Work cards" };

export default async function WorkCardsPage() {
  const [{ settings, source }, { rows }, published] = await Promise.all([readSettings(), listRows(resourceFrom("projects")), getProjects()]);
  const newest = new Map(published.map((project) => [project.slug, project.version]));
  const projects = rows.map(cardProjectFrom).map((project) => ({ ...project, version: newest.get(project.slug) ?? project.version }));
  return (
    <>
      <AdminPageHeader
        title="Work cards"
        description="Each product's card on the home page and /work: its name, description and website, whether it's featured, and a short video (a minute at most) or the ring art. + Add project puts a new one on the site."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <WorkCardsForm projects={projects} initial={settings.work.cards} readOnly={source === "built-in"} uploadsEnabled={features.uploads} />
    </>
  );
}
