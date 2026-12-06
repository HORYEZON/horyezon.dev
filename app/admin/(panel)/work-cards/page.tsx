/**
 * /admin/work-cards — how each product's card looks in "Products I've
 * designed, built and run" (v1.7): its video (a minute at most) or the drawn
 * ring art with its own colours, letters and version, with the card as
 * visitors see it. See components/admin/WorkCardsForm.tsx and lib/work.ts.
 * (The project itself, its name, tagline and cover, is Admin → Projects'.)
 */
import type { Metadata } from "next";
import { AdminPageHeader, ReadOnlyNotice } from "@/components/admin/AdminBits";
import { WorkCardsForm } from "@/components/admin/WorkCardsForm";
import { readSettings } from "@/lib/admin/settings";
import { getProjects } from "@/lib/content";
import { features } from "@/lib/env";

export const metadata: Metadata = { title: "Work cards" };

export default async function WorkCardsPage() {
  const [{ settings, source }, projects] = await Promise.all([readSettings(), getProjects()]);
  return (
    <>
      <AdminPageHeader
        title="Work cards"
        description="Each product's card on the home page and /work: a short video (a minute at most), or the ring art with its own circle colours, letters and version."
      />
      {source === "built-in" ? <ReadOnlyNotice /> : null}
      <WorkCardsForm projects={projects} initial={settings.work.cards} readOnly={source === "built-in"} uploadsEnabled={features.uploads} />
    </>
  );
}
