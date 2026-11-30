/**
 * app/(site)/museum/page.tsx — the Museum Room.
 *
 * v0.3: the doors in 2D. The walk-through 3D room arrives in v0.5 (Phase 4)
 * and sits above this list, which stays as its fallback.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DoorList } from "@/components/museum/DoorList";
import { PageHeader } from "@/components/ui/Section";
import { getProjects, getSiteSettings } from "@/lib/content";
import { doorsFromProjects } from "@/lib/museum/doors";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Museum Room",
  description: "One room, a door for every product. Open a door to step into the live product.",
  alternates: { canonical: "/museum" },
};

export default async function MuseumPage() {
  const [settings, projects] = await Promise.all([getSiteSettings(), getProjects()]);
  if (!settings.features.museum) notFound();
  const doors = doorsFromProjects(projects);

  return (
    <>
      <PageHeader
        kicker="Museum Room"
        title="A door for every product"
        lede="Open a door and you're in the product itself. Doors that aren't live yet lead to the case study."
      />
      <div className="container-page py-12 sm:py-16">
        <p className="mb-8 font-mono text-xs text-subtle">The walk-through 3D room opens in v0.5. These are its doors.</p>
        <DoorList doors={doors} />
      </div>
    </>
  );
}
